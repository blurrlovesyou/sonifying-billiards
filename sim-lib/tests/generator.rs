//! Testing module for the language generator

mod common;

#[cfg(test)]
mod test {
  use std::{f64::consts::TAU, num::NonZeroUsize};
  fn regular_polygon(n: usize) -> (Vec<f64>, Vec<f64>) {
    (0..n)
      .map(|i| {
        let theta = TAU * i as f64 / n as f64;
        (theta.cos(), theta.sin())
      })
      .unzip()
  }
  #[test]
  fn accepts_convex_polygon() {
    let (xs, ys) = regular_polygon(7);
    let sim = sim_lib::Simulation::init_sim(0.0, 0.0, 1.0, 0.3, &xs, &ys, "a").unwrap();
    assert!(sim_lib::generator::Generator::init_generator(&sim).is_ok());
  }

  #[test]
  fn rejects_non_convex_polygon() {
    let xs = vec![0.0, 1.0, 0.0, -1.0];
    let ys = vec![0.0, 1.0, 0.5, 1.0];
    let sim = sim_lib::Simulation::init_sim(0.0, 0.0, 1.0, 0.3, &xs, &ys, "a").unwrap();

    let result = sim_lib::generator::Generator::init_generator(&sim);
    assert_eq!(result.err(), Some("Polygon is not convex"));
  }

  #[test]
  fn generates_the_expected_language() {
    let (xs, ys) = regular_polygon(50);
    let sim = sim_lib::Simulation::init_sim(0.0, 0.0, 1.0, 0.3, &xs, &ys, "bench").unwrap();

    let mut app = sim_lib::generator::Generator::init_generator_with_values(&sim, 7, 10).unwrap();

    let root = app.language.get_node_id_at(NonZeroUsize::new(1).unwrap()).unwrap();
    app.generate();

    // print!("{}", root.debug_pretty_print(&app.language));
    assert_eq!(5650, app.list_words().len());
  }

  #[test]
  fn wedging() {
    use nalgebra::{Point2, Vector2};

    let apex = Point2::new(0.0, 0.0);
    let v1 = Vector2::new(1.0, 0.0);
    let v2 = Vector2::new(0.0, 1.0);

    let wedge = sim_lib::Wedge { apex, v1, v2 };

    // Edge exactly on v1 boundary - should be rejected
    let edge_on_v1 = sim_lib::Edge {
      p1: Point2::new(0.0, 0.0),
      p2: Point2::new(-1.5, -2.82),
      label: String::new(),
    };

    // Edge exactly on v2 boundary - should be rejected
    let edge_on_v2 = sim_lib::Edge {
      p1: Point2::new(-1.0, 0.0),
      p2: Point2::new(0.0, 3.0),
      label: String::new(),
    };

    // Edge with endpoint exactly at apex - should be rejected
    let edge_at_apex = sim_lib::Edge {
      p1: Point2::new(0.0, 0.0),
      p2: Point2::new(-5.5, -1.0),
      label: String::new(),
    };

    let edges: Box<[sim_lib::Edge]> = vec![edge_on_v1, edge_on_v2, edge_at_apex].into_boxed_slice();

    let result = sim_lib::wedge_filter(&edges, &wedge);

    assert_eq!(
      result.len(),
      0,
      "Case 1: Edges that only touch the wedge boundary should be filtered out. \
         Got {} edges instead of 0.",
      result.len()
    );
  }
  #[test]
  #[allow(clippy::uninlined_format_args)]
  fn wedging2() {
    use nalgebra::{Point2, Vector2};

    // Wedge = open first quadrant: apex at origin, v1 along +x, v2 along +y.
    let wedge = sim_lib::Wedge {
      apex: Point2::new(0.0, 0.0),
      v1: Vector2::new(1.0, 0.0),
      v2: Vector2::new(0.0, 1.0),
    };

    // (A) One endpoint sits exactly on the +x ray (v1); the body dips into the
    //     fourth quadrant. Touches the boundary only at the single point (2,0).
    let touch_v1 = sim_lib::Edge {
      p1: Point2::new(2.0, 0.0),
      p2: Point2::new(4.0, -2.0),
      label: "touch_v1".into(),
    };

    // (B) One endpoint sits exactly on the +y ray (v2); the body is in the
    //     second quadrant. Touches the boundary only at (0,3).
    let touch_v2 = sim_lib::Edge {
      p1: Point2::new(0.0, 3.0),
      p2: Point2::new(-2.0, 5.0),
      label: "touch_v2".into(),
    };

    // (C) Edge lies flat ALONG the +x ray (v1): pure boundary overlap, zero interior.
    let along_v1 = sim_lib::Edge {
      p1: Point2::new(1.0, 0.0),
      p2: Point2::new(3.0, 0.0),
      label: "along_v1".into(),
    };

    let edges: Box<[sim_lib::Edge]> = vec![touch_v1, touch_v2, along_v1].into_boxed_slice();

    let result = sim_lib::wedge_filter(&edges, &wedge);

    // None of these have any positive-length overlap with the open wedge,
    // so all of them must be filtered out.
    let leaked: Vec<&str> = result.iter().map(|e| e.label.as_str()).collect();
    assert!(
      result.is_empty(),
      "Grazing edges must be excluded, but these leaked through the \
         ray_segment_intersect(...).is_some() branch: {:?}",
      leaked,
    );
  }
}
