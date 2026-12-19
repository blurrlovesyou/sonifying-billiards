use itertools::Itertools;
use nalgebra::{Affine2, Matrix2, Point2, Vector2};

use crate::{
  Polygon,
  structures::{polygon::Edge, wedge::Wedge},
};

pub const EPSILON: f64 = 1e-10;

pub fn cross2(a: &Vector2<f64>, b: &Vector2<f64>) -> f64 {
  a.x * b.y - a.y * b.x
}

pub fn ray_segment_intersect(origin: &Point2<f64>, ray: &Vector2<f64>, edge: &Edge) -> Option<Point2<f64>> {
  let segment = edge.p2 - edge.p1;
  let denom: f64 = cross2(ray, &segment);

  if denom.abs() <= EPSILON {
    return None;
  }

  let v = edge.p1 - origin;
  let t: f64 = cross2(&v, &segment) / denom;
  let u: f64 = cross2(&v, ray) / denom;

  if (0.0..1.0).contains(&u) && t >= EPSILON {
    Some(origin + t * ray)
  } else {
    None
  }
}

pub fn reflect(direction: Vector2<f64>, edge: &Edge) -> Vector2<f64> {
  // Calculate the normal of the edge the ray is reflecting off of
  let e = edge.p2 - edge.p1;
  let mut normal = Vector2::new(-e.y, e.x).normalize();

  if normal.dot(&direction) > 0.0 {
    normal = -normal;
  }

  // Calculate the direction of the reflection around the normal
  direction - 2.0 * (direction.dot(&normal) * normal)
}

pub fn reflection_transform(axis: &Edge) -> Affine2<f64> {
  let dir_norm = Vector2::from(axis.p1 - axis.p2).normalize();
  let ref_mat = 2.0 * (dir_norm * dir_norm.transpose()) - Matrix2::<f64>::identity();
  let translate = axis.p1.coords - ref_mat * axis.p1.coords;

  let mut transform = ref_mat.to_homogeneous();
  transform[(0, 2)] = translate.x;
  transform[(1, 2)] = translate.y;
  Affine2::from_matrix_unchecked(transform)
}

/// Function that takes a boxed slice of edges and returns them with the transformation applied.
/// Preserves the order of points.
pub fn apply_transform(edges: &[Edge], transform: Affine2<f64>) -> Box<[Edge]> {
  let new_edges: Vec<Edge> = edges
    .iter()
    .map(|a| Edge {
      p1: transform.transform_point(&a.p1),
      p2: transform.transform_point(&a.p2),
      label: a.label.clone(),
    })
    .collect();
  new_edges.into_boxed_slice()
}

// Helper function to check if a point is within the wedge's two direction vector (but not necessarily touching them).
pub fn point_in_wedge(point: &Point2<f64>, wedge: &Wedge) -> bool {
  let v = point - wedge.apex;

  cross2(&wedge.v1, &v) >= EPSILON && cross2(&v, &wedge.v2) >= EPSILON
}

/// Filters the provided edges based on whether they are "visible" by the wedge.
/// Edges that only "graze" the boundary (only one point on the boundary) are excuded
// I was wrong, it should not be a retain as we want to reuse the wider view. - Arnas, 12-06
// TODO: Make sure that edges with only a point on the edge of the wedge do not get counted
#[must_use]
pub fn wedge_filter(edges: &[Edge], wedge: &Wedge) -> Box<[Edge]> {
  edges
    .iter()
    .filter(|x| {
      // If either endpoint is strictly inside the wedge, keep the edge
      if point_in_wedge(&x.p1, wedge) || point_in_wedge(&x.p2, wedge) {
        return true;
      }
      //test if the midpoint is inside the wedge and if so keep it (solves the case of a long edge that has endpoints touching)
      let mid = Point2::from((x.p1.coords + x.p2.coords) / 2.0);
      if point_in_wedge(&mid, wedge) {
        return true;
      }

      // Otherwise check for proper intersections with the wedge vectors but
      // exclude the 'grazing' ones that only touch once.
      let mut intersects = false;

      if let Some(p) = ray_segment_intersect(&wedge.apex, &wedge.v1, x) {
        let d1 = (p - x.p1).norm();
        let d2 = (p - x.p2).norm();
        if d1 >= EPSILON && d2 >= EPSILON {
          intersects = true;
        }
      }

      if !intersects && let Some(p2) = ray_segment_intersect(&wedge.apex, &wedge.v2, x) {
        let d1 = (p2 - x.p1).norm();
        let d2 = (p2 - x.p2).norm();
        if d1 >= EPSILON && d2 >= EPSILON {
          intersects = true;
        }
      }

      intersects
    })
    .cloned()
    .collect()
}

pub fn is_convex(polygon: &Polygon) -> bool {
  let n = polygon.vertices.len();
  polygon
    .vertices
    .iter()
    .cycle()
    .skip(n - 1)
    .take(n + 2)
    .tuple_windows()
    .try_fold(0, |sign, (p, p1, p2)| {
      let e1: Vector2<f64> = p1 - p;
      let e2: Vector2<f64> = p2 - p1;
      let cross = cross2(&e1, &e2);
      if cross.abs() <= EPSILON {
        return Ok(sign);
      }
      let s = if cross > 0.0 { 1 } else { -1 };
      if sign == 0 {
        Ok(s)
      } else if s == sign {
        Ok(sign)
      } else {
        Err(())
      }
    })
    .is_ok()
}
