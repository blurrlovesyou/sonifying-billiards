//! Sonnifying billiards simulation crate
//! This crate encompasses the simulation logic and mathematical calculations as well as the API
//! that gets exported into JS
//!
//! Simulation:
//!
//! The simulation mainly consists of a sub-module structures with three sub-sub-modules: ball,
//! polygon and geometry. The documentation for those can be found in the respective submodules.
//!
//!
pub use crate::common::wedge_filter;
use crate::common::{ray_segment_intersect, reflect};
use crate::generator::Generator;
pub use crate::structures::wedge::Wedge;
pub use crate::structures::{
  ball::Ball,
  polygon::{Edge, Polygon},
};
use nalgebra::{Point2, Vector2};
use serde::{Deserialize, Serialize};
use wasm_bindgen::prelude::*;

mod common;
pub mod generator;
mod structures;

/// Struct that encompasses the simulation
#[derive(Debug, Serialize, Deserialize, PartialEq, Clone)]
pub struct Simulation {
  originals: (Point2<f64>, Vector2<f64>),
  /// The polygon within which the ball bounces
  pub polygon: Polygon,
  /// The ball that bounces around the polygon
  pub ball: Ball,
  /// Backtrace of all the positions that the ball has had upo collision with a wall
  pub history: Vec<Point2<f64>>,
  /// This is the id of the most recent edge that has been hit
  pub last_hit_edge: Option<usize>,
}

#[derive(Debug)]
#[wasm_bindgen]
#[allow(missing_docs)]
/// Public export of coordinate struct so that the coordinate is available as an object with x and y
/// instead of a 2-element array
pub struct Coord {
  /// x coordinate
  pub x: f64,
  /// y cordinate
  pub y: f64,
}

impl Simulation {
  /// Initialize simulation. The simulation can then step and retain the history of the ball
  ///
  /// `b_x, b_y` - x and y coordinates of the ball
  ///
  /// `d_x, d_y` - direction vector of the ball. Does not need to be normalized. Important: make sure
  /// this is a vector in the direction and not a point
  ///
  /// # Errors
  ///
  /// Throws an error when trying to initiate simulation with a ball outside of the polygon
  pub fn init_sim(b_x: f64, b_y: f64, d_x: f64, d_y: f64, p_x: &[f64], p_y: &[f64], p_id: &str) -> Result<Simulation, &'static str> {
    let ball: Ball = Ball::new(b_x, b_y, d_x, d_y);
    let polygon: Polygon = Polygon::new(p_id, p_x, p_y);

    if !polygon.contains_point(ball.position) {
      return Err("Point is not inside of the polygon");
    }

    Ok(Simulation {
      originals: (Point2::new(b_x, b_y), Vector2::new(d_x, d_y).normalize()),
      polygon,
      ball,
      history: vec![],
      last_hit_edge: None,
    })
  }
  /// Progresses the simulation one step
  ///
  /// A step is defined as the next position and direction at the time of collision with an edge.
  ///
  /// Returns nothing, modifies the internal ball position
  pub fn step(&mut self) {
    let mut closest: Option<(usize, &Edge, Point2<f64>)> = None;

    for (i, edge) in self.polygon.edges.iter().enumerate() {
      if Some(i) == self.last_hit_edge {
        continue;
      }
      let Some(p) = ray_segment_intersect(&self.ball.position, &self.ball.direction, edge) else {
        continue;
      };
      if closest
        .as_ref()
        .is_none_or(|c| nalgebra::distance(&p, &self.ball.position) < nalgebra::distance(&c.2, &self.ball.position))
      {
        closest = Some((i, edge, p));
      }
    }

    if let Some((edge_id, edge, point)) = closest {
      let new_dir = reflect(self.ball.direction, edge);
      self.history.push(self.ball.position);
      self.ball.position = point;
      self.ball.direction = new_dir;
      self.last_hit_edge = Some(edge_id);
    }
  }

  /// Progresses the simulation for n steps
  ///
  /// A step is defined as the next position and direction at the time of collision with an edge.
  ///
  /// Returns nothing, modifies the internal ball position
  pub fn step_times(&mut self, n: u32) {
    for _ in 0..n {
      self.step();
    }
  }

  /// Resets the simulation to its original values.
  pub fn reset(&mut self) {
    let (org_pos, org_dir) = self.originals;
    self.ball.position = org_pos;
    self.last_hit_edge = None;
    self.ball.direction = org_dir;
    self.history.clear();
  }

  /// Exports a simulation. The output will be a formatted JSON string
  /// # Errors
  /// Throws an error if the conversion into JSON fails
  pub fn export(&self) -> Result<String, String> {
    let mut new = self.clone();
    new.ball.position = self.originals.0;
    new.ball.direction = self.originals.1;
    String::try_from(new)
  }

  /// Imports a simulation from a formatted JSON string.
  ///
  /// # Errors
  /// Throws an error if the conversion fails or the formatting is invalid
  pub fn import(value: &str) -> Result<Self, String> {
    Simulation::try_from(value)
  }
}

impl TryFrom<&str> for Simulation {
  type Error = String;

  fn try_from(value: &str) -> Result<Self, Self::Error> {
    serde_json::from_str(value).map_err(|e| e.to_string())
  }
}

impl TryFrom<Simulation> for String {
  type Error = String;

  fn try_from(value: Simulation) -> Result<Self, Self::Error> {
    serde_json::to_string(&value).map_err(|e| e.to_string())
  }
}

/// Wrapper structure to allow JS to utilise the simulation functions. Offers type conversion and useful helper functions.
#[wasm_bindgen]
#[allow(dead_code)] // Annotation to suppress unused function warnings, since these functions are
// meant to get exported to JS and are not used within the crate
pub struct SimAPI {
  sim: Simulation,
  generator: Option<generator::Generator>,
}

#[wasm_bindgen]
#[allow(dead_code, clippy::must_use_candidate)]
// Annotation to suppress unused and must_use function warnings, since these functions are
// meant to get exported to JS and are not used within the crate
/// API for JS to interract with the sim crate
impl SimAPI {
  /// Initialize simulation. The simulation can then step and retain the history of the ball
  /// For further documentation see `Simulation::init_sim(...)`
  /// # Errors
  /// See `Simulation::init_sim(...)`
  pub fn init_sim(b_x: f64, b_y: f64, d_x: f64, d_y: f64, p_x: &[f64], p_y: &[f64], p_id: &str) -> Result<SimAPI, JsValue> {
    let sim: Simulation = Simulation::init_sim(b_x, b_y, d_x, d_y, p_x, p_y, p_id).map_err(JsValue::from_str)?;
    Ok(SimAPI { sim, generator: None })
  }
  /// Progress the simulation by one step.
  /// For further documentation, see `Simulation::step()`
  pub fn step(&mut self) {
    self.sim.step();
  }
  /// Progress the simulation by n steps
  pub fn step_times(&mut self, n: u32) {
    self.sim.step_times(n);
  }
  /// Returns the current ball position as a typed array in the form [x, y]
  pub fn get_pos(&self) -> Box<[f64]> {
    Box::new([self.sim.ball.position.x, self.sim.ball.position.y])
  }

  /// Returns the simulation history as an array of typed arrays in the form [[x0,y0], [x1,y1],
  /// ...]
  pub fn get_history(&self) -> Box<[Coord]> {
    self.sim.history.iter().map(|p| Coord { x: p.x, y: p.y }).collect()
  }

  /// Returns the current ball movement direction as a typed array in the form [x, y]
  pub fn get_dir(&self) -> Box<[f64]> {
    Box::new([self.sim.ball.direction.x, self.sim.ball.direction.y])
  }

  /// Sets the direction of the ball in the simulation
  pub fn set_dir(&mut self, x: f64, y: f64) {
    self.sim.ball.direction = Vector2::new(x, y).normalize();
  }

  /// Helper function to check whether a polygon contains a point. Returns either true or false
  pub fn polygon_contains(bx: f64, by: f64, xs: &[f64], ys: &[f64], p_id: &str) -> bool {
    let poly: Polygon = Polygon::new(p_id, xs, ys);
    poly.contains_point(Point2::new(bx, by))
  }

  /// Returns the index of the most recent hited edge
  pub fn get_last_hit_edge(&self) -> Option<usize> {
    self.sim.last_hit_edge
  }

  /// Initialises the language generator with the provided `k` and `time_limit` values
  pub fn init_gen(&mut self, k: usize, time_limit: u64) {
    self.generator = Some(generator::Generator::init_generator_with_values(&self.sim, k, time_limit).unwrap_throw());
  }

  /// Initialises the language generator with the default values
  pub fn init_get_default(&mut self) {
    self.generator = Some(generator::Generator::init_generator(&self.sim).unwrap_throw());
  }

  /// Returns the language of the simulation. The configuration on which the genration is run is the initial configuration of the ball.
  /// # Errors
  /// Throws an error if the function is run before the language generator is initialised
  pub fn get_language(&mut self) -> Result<Box<[String]>, JsValue> {
    match &mut self.generator {
      None => Err(JsValue::from_str("The generator has not been initialised")),
      Some(g) => Ok(g.list_words()),
    }
  }

  /// Resets the simulation to the original values
  pub fn reset(&mut self) {
    self.sim.reset();
  }

  /// Imports a simulation from a JSON description.
  /// # Errors
  /// Throws an error if the JSON schema is invalid or if the conversion into `Simulation` fails
  pub fn import(json: &str) -> Result<SimAPI, JsValue> {
    let sim: Simulation = Simulation::import(json)?;
    Ok(SimAPI { sim, generator: None })
  }

  /// Validates the import schema
  /// # Errors
  /// Throws an error if the schema is not a valid simulation
  pub fn validate_import(json: &str) -> Result<(), JsError> {
    match Simulation::import(json) {
      Ok(_) => Ok(()),
      Err(_) => Err(JsError::new("Invalid JSON")),
    }
  }

  /// Converts a Simulation into its JSON schema desciption
  /// # Errors
  /// Throws an error if the conversion into JSON fails
  pub fn export(&self) -> Result<String, JsValue> {
    let json = self.sim.export()?;
    Ok(json)
  }
}
