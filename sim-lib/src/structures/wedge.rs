use nalgebra::{Point2, Vector2};
use serde::{Deserialize, Serialize};

/// View representation used in simulations.
#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Wedge {
  /// Origin point of the view
  pub apex: Point2<f64>,
  /// Left boundary of the view cone
  pub v1: Vector2<f64>,
  /// Right boundary of the view cone
  pub v2: Vector2<f64>
}

impl Wedge {
  /// Initialises the wedge with the given origin and the boundary vectors.
  /// Normalises the vectors.
  #[must_use]
  pub fn new(apex: Point2<f64>, v1: Vector2<f64>, v2: Vector2<f64>) -> Self {
    Self { apex, v1: v1.normalize(), v2: v2.normalize()}
  }
}
