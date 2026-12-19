use criterion::{BatchSize, BenchmarkId, Criterion, criterion_group, criterion_main};
use sim_lib::{Simulation, generator};
use std::{f64::consts::TAU, hint::black_box, num::NonZeroUsize};

fn regular_polygon(n: usize) -> (Vec<f64>, Vec<f64>) {
  (0..n)
    .map(|i| {
      let theta = TAU * i as f64 / n as f64;
      (theta.cos(), theta.sin())
    })
    .unzip()
}

fn generator_benchmark(c: &mut Criterion) {
  let simulation = sim_lib::Simulation::init_sim(
    0.0,
    0.0, 
    1.0,
    0.3, 
    &[1.000000, 0.623490, -0.222521, -0.900969, -0.900969, -0.222521, 0.623490],
    &[0.000000, 0.781831, 0.974928, 0.433884, -0.433884, -0.974928, -0.781831],
    "test",
  )
  .unwrap();

  let mut group = c.benchmark_group("word_length");
  for sides in [3, 4, 7, 10, 13].iter() {
    for k in [5, 10, 15, 20, 25, 30, 35].iter() {
      group.bench_with_input(
        BenchmarkId::from_parameter(format!("{sides}-gon_with_k={k}")),
        &(sides, k),
        |b, &(sides, k)| {
          b.iter_batched(
            || {
              let (xs, ys) = regular_polygon(*sides as usize);
              let sim = sim_lib::Simulation::init_sim(0.0, 0.0, 1.0, 0.3, &xs, &ys, "bench").unwrap();
              sim_lib::generator::Generator::init_generator_with_values(&sim, *k as usize, 10)
            },
            |mut app| {
              app.as_mut().unwrap().generate();
              black_box(app)
            },
            BatchSize::SmallInput,
          );
        },
      );
    }
  }
  group.finish();
}

criterion_group!(benches, generator_benchmark);
criterion_main!(benches);
