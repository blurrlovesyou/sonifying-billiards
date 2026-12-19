//! Polygon crate. Responsible for the polygon-specific checks and getters
use nalgebra::Point2;
use serde::{Deserialize, Serialize};

/// Representation of the polygon used in simulations.
#[derive(Debug, Serialize, Deserialize, PartialEq, Clone)]
pub struct Polygon {
  /// Id of the polygon
  pub id: String,
  /// Ordered array of the polygon vertices
  pub vertices: Box<[Point2<f64>]>,
  /// Ordered array of the polygon edges
  pub edges: Box<[Edge]>,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
/// Representation of the edge used in simulations.
pub struct Edge {
  /// Endpoint of the edge.
  pub p1: Point2<f64>,
  /// Endpoint of the edge.
  pub p2: Point2<f64>,
  /// Label of the edge used as the symbol in language generation.
  /// Currently only the incremental id of the edge as a string
  pub label: String,
}

impl Polygon {
  /// Generates a new polygon from vertex coordinates.
  /// Assumes that the i-th element of both arrays matches the coordinates of the i-th vertex
  /// Assumes that the vertices are ordered clockwise
  #[must_use]
  pub fn new(id: &str, x: &[f64], y: &[f64]) -> Self {
    let mut vertices: Box<[Point2<f64>]> = x.iter().zip(y.iter()).map(|(x, y)| Point2::new(*x, *y)).collect();

    let (sum_x, sum_y) = vertices.iter().fold((0.0, 0.0), |(xs, ys), p| (xs + p.x, ys + p.y));
    let centroid = Point2::new(sum_x / vertices.len() as f64, sum_y / vertices.len() as f64);

    vertices.sort_by(|a, b| {
      let angle_a = (a.y - centroid.y).atan2(a.x - centroid.x);
      let angle_b = (b.y - centroid.y).atan2(b.x - centroid.x);
      angle_a.partial_cmp(&angle_b).unwrap_or(std::cmp::Ordering::Equal)
    });

    let edges: Box<[Edge]> = vertices
      .iter()
      .zip(vertices.iter().cycle().skip(1))
      .enumerate()
      .take(vertices.len())
      .map(|(i, (a, b))| Edge {
        p1: *a,
        p2: *b,
        label: i.to_string(),
      })
      .collect();
    Polygon {
      id: String::from(id),
      vertices,
      edges,
    }
  }

  /// Standard ray-cast algorithm for testing whether a point is within a polygon
  #[must_use]
  pub fn contains_point(&self, p: Point2<f64>) -> bool {
    const EPSILON: f64 = 1e-7;
    let eps = EPSILON;
    let mut inside = false;
    for edge in &self.edges {
      // exact vertex match (within tolerance)
      if (edge.p1.x - p.x).abs() <= eps && (edge.p1.y - p.y).abs() <= eps {
        return true;
      }
      if (edge.p2.x - p.x).abs() <= eps && (edge.p2.y - p.y).abs() <= eps {
        return true;
      }

      // check if point is on the edge segment (collinear + within bbox)
      let cross = (p.y - edge.p1.y) * (edge.p2.x - edge.p1.x) - (p.x - edge.p1.x) * (edge.p2.y - edge.p1.y);
      if cross.abs() <= eps {
        let min_x = edge.p1.x.min(edge.p2.x) - eps;
        let max_x = edge.p1.x.max(edge.p2.x) + eps;
        let min_y = edge.p1.y.min(edge.p2.y) - eps;
        let max_y = edge.p1.y.max(edge.p2.y) + eps;
        if p.x >= min_x && p.x <= max_x && p.y >= min_y && p.y <= max_y {
          return true;
        }
      }

      // ray-cast parity test (toggle on proper crossings)
      if (edge.p1.y > p.y) != (edge.p2.y > p.y) {
        let intersect = (p.y - edge.p1.y) * (edge.p2.x - edge.p1.x) / (edge.p2.y - edge.p1.y) + edge.p1.x;
        if p.x < intersect {
          inside = !inside;
        }
      }
    }

    inside
  }
}
