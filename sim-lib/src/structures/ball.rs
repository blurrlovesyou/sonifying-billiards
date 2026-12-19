use nalgebra::Point2;
use nalgebra::Vector2;
use serde::{Serialize, Deserialize};

#[derive(Debug, Serialize, Deserialize, PartialEq, Clone)]
/// Ball representation used in simulations.
pub struct Ball {
  /// Current coordinates of the ball
  pub position: Point2<f64>,
  /// Current direction of the ball
  pub direction: Vector2<f64>,
}

impl Ball {
  /// Initialises a new ball with the coordinates and the direction vector.
  /// The function normalises the vector.
  #[must_use]
  pub fn new(x: f64, y: f64, dx: f64, dy: f64) -> Self {
    let position: Point2<f64> = Point2::new(x, y);
    let direction: Vector2<f64> = Vector2::new(dx, dy).normalize();
    Self { position, direction }
  }
}
