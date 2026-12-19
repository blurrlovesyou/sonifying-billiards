//! Integration testing for the `sim_lib` crate

mod common;

#[cfg(test)]
mod test {
  use super::common::*;
  use nalgebra::Vector2;
use sim_lib::Simulation;

  #[test]
  fn polygon_bound_test() {
    let (xs, ys) = unit_square();
    let result1 = Simulation::init_sim(5.0, 5.0, 1.0, 0.0, &xs, &ys, "a");
    assert!(result1.is_err());
    let result2 = Simulation::init_sim(0.0, 0.0, 1.0, 0.0, &xs, &ys, "b");
    assert!(result2.is_ok());
  }

  #[test]
  fn lateral_bounce() {
    let (xs, ys) = unit_square();
    let mut sim = Simulation::init_sim(0.0, 0.0, 1.0, 0.0, &xs, &ys, "a").unwrap();
    sim.step_times(4);
    // Check that the ball is going in the right direction
    assert!(approx(sim.ball.direction.x, 1.0));
    // Check that the ball has had the correct amount of bounces
    assert_eq!(sim.history.len(), 4);
  }

  #[test]
  fn diagonal_bounce() {
    let (xs, ys) = unit_square();
    // Set the direction vector to 45 deg
    let dir = (1.0_f64 / 2.0_f64.sqrt(), 1.0_f64 / 2.0_f64.sqrt());
    // Init the simulation at the bottom middle of the square
    let mut sim = Simulation::init_sim(0.0, -1.0, dir.0, dir.1, &xs, &ys, "a").unwrap();
    // Take 4 steps, should return to original position
    sim.step_times(4);
    // Check that it is in the original position and has the correct direction
    assert!(approx(sim.ball.position.x, 0.0));
    assert!(approx(sim.ball.position.y, -1.0));
    assert!(approx(sim.ball.direction.x, dir.0));
    assert!(approx(sim.ball.direction.y, dir.1));

    // Test with large number of bounces
    sim.step_times(400);

    assert!(approx(sim.ball.position.x, 0.0));
    assert!(approx(sim.ball.position.y, -1.0));
    assert!(approx(sim.ball.direction.x, dir.0));
    assert!(approx(sim.ball.direction.y, dir.1));
  }

  #[test]
  fn non_standard_angle_bounce() {
    let (xs, ys) = unit_square();
    let mut sim = Simulation::init_sim(0.0, -1.0, 7.0, 3.0, &xs, &ys, "a").unwrap();
    let _dir = Vector2::new(7.0, 3.0).normalize();
    sim.step();
    
    dbg!(sim.ball.position);
    assert!(approx(sim.ball.position.x, 1.0));
    assert!(approx(sim.ball.position.y, -0.571_429));
  }
  #[test]
    fn test_import_export() {
      let (xs, ys) = unit_square();
      let sim = Simulation::init_sim(0.0, -1.0, 7.0, 3.0, &xs, &ys, "a").unwrap();
      let export_json = sim.export().unwrap();
      println!("{}", export_json.clone());
      let sim2 = Simulation::import(export_json.as_str()).unwrap();
      print!("{}", sim2.export().unwrap());
      assert!(sim.ball == sim2.ball && sim.polygon == sim2.polygon);
    }
}
