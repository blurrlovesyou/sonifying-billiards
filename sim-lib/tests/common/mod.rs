
const EPSILON: f64 = 1e-5;

pub fn approx(a: f64, b: f64) -> bool {
  (a - b).abs() < EPSILON
}

pub fn unit_square() -> (Vec<f64>, Vec<f64>) {
  let xs = vec![-1.0, 1.0, 1.0, -1.0];
  let ys = vec![-1.0, -1.0, 1.0, 1.0];
  (xs, ys)
}
