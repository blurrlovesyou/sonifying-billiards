//! Generator module

use std::collections::VecDeque;

use indextree::{Arena, NodeId};
use nalgebra::{Affine2, Point2, Vector2};

use crate::Polygon;
use crate::common::{cross2, is_convex};
use crate::{
  Simulation,
  common::{apply_transform, reflection_transform},
  structures::{polygon::Edge, wedge::Wedge},
  wedge_filter,
};

/// Data wrapper for the language tree nodes.
#[derive(Debug)]
pub struct NodeData {
  /// The view through the edge
  pub view: Option<Wedge>,
  /// Label of the edge in the node
  pub label: String,
  /// Transformation matrix of the polygon reflected around the edge.
  /// This matrix is a composite of both reflection and translation matrices, so applying it to the original polygon puts in in the unfolded position
  pub transform: Affine2<f64>,
}

struct Configuration {
  polygon: Polygon,
  start: Point2<f64>,
}

impl std::fmt::Display for NodeData {
  fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
    write!(f, "{}", self.label)
  }
}

/// The generator structure for the language of the polygon.
/// Takes the `Simulation` and generates a language from the initial configuration: polygon and ball position
/// Only works for convex polygons.
/// By default generates words up to length k = 7
pub struct Generator {
  /// The configuration from which we generate the language
  configuration: Configuration,
  /// Maximum length of the generated words(depth of the tree).
  pub k: usize,
  /// Tree containing the language of the polygon. Performing a prefix traversal of the tree produces the list of all words up until length k.
  pub language: Arena<NodeData>,
  /// Timeout limit for the language generation. Currently unsused.
  pub time_limit: u64,
}

#[allow(dead_code)]
impl Generator {
  const DEFAULT_K: usize = 7;
  const DEFAULT_TIME_LIMIT: u64 = 20;

  /// Initialises the generator struct with the default values
  #[must_use]
  pub fn init_generator(simulation: &Simulation) -> Result<Self, &'static str> {
    if is_convex(&simulation.polygon) {
      Generator::init_generator_with_values(simulation, Self::DEFAULT_K, Self::DEFAULT_TIME_LIMIT)
    } else {
      Err("Polygon is not convex")
    }
  }

  /// Initialises the generator with custom length and timeout values
  #[must_use]
  pub fn init_generator_with_values(simulation: &Simulation, k: usize, time_limit: u64) -> Result<Self, &'static str> {
    if is_convex(&simulation.polygon) {
      let mut a: Arena<NodeData> = Arena::new();
      a.new_node(NodeData {
        view: None,
        label: "root".into(),
        transform: Affine2::identity(),
      });
      Ok(Self {
        configuration: Configuration {
          polygon: simulation.polygon.clone(),
          start: simulation.originals.0,
        },
        k,
        language: a,
        time_limit,
      })
    } else {
      Err("Polygon is not convex")
    }
  }

  /// Generates the full language of the simulation configuration up unti words of length k
  /// The language is stored in an arena-based indextree.
  /// # Panics
  /// Panics if the root node is not found, which should never happen, as the generator init pushes the root to the tree
  pub fn generate(&mut self) {
    // Step 1: Extract the initial configuration from the simulation
    let edges = &self.configuration.polygon.edges;
    let start = self.configuration.start;

    // Step 2: Add the initial views to the top level
    // TODO: Add a check of whether the edge is actually reachable(non-convex polygons)

    let root: NodeId = self.language.iter_node_ids().nth(0).expect("Cannot find root node"); // Hacky, but works because of how the tree gets constructed
    let mut cursor: Vec<(NodeId, usize)> = vec![];
    for e in edges {
      let v1: Vector2<f64> = Vector2::from(e.p1 - start);
      let v2: Vector2<f64> = Vector2::from(e.p2 - start);
      // Adds a child to the root with the edge label, the view wedge and the reflection transform.
      let id = root.append_value(
        NodeData {
          view: Some(Wedge::new(start, v1, v2)),
          label: e.label.clone(),
          transform: reflection_transform(e),
        },
        &mut self.language,
      ); // Cloning here is bad practice, but edge labels are not fully implemented yet
      // Pushes the first level to the cursor
      cursor.push((id, 1));
    }

    // Step 3: Walk the tree and extend word by word
    while let Some((id, depth)) = cursor.pop() {
      if depth >= self.k {
        continue;
      }
      let arena = &mut self.language;

      let (view, label, transform): (Wedge, String, Affine2<f64>) = {
        let node_data = arena.get(id).expect("Cannot get node data").get();
        (
          node_data.view.as_ref().expect("Cannot get view from node data").clone(),
          node_data.label.clone(),
          node_data.transform,
        )
      };
      let reflected_polygon = apply_transform(&self.configuration.polygon.edges, transform);

      let visible_edges: Box<[Edge]> = wedge_filter(&reflected_polygon, &view);

      // For each visible edge we have to:
      // 1. Restrict it's view cone
      // 2. Construct the new transformation by applying reflection around said edge
      // 3. Add it as a child of the current cursor node
      // 4. Push it onto the cursor (Yippee DFS with no recursion, cause recursion sucks ass)
      for e in visible_edges {
        if e.label == label {
          continue;
        }
        let d1 = e.p1 - view.apex;
        let d2 = e.p2 - view.apex;

        // Figure out which way to order the wedge vectors
        let (left_vector, right_vector) = if cross2(&d1, &d2) >= 0.0 { (d1, d2) } else { (d2, d1) };

        let left_restrict = if cross2(&view.v1, &left_vector) >= crate::common::EPSILON {
          left_vector
        } else {
          view.v1
        };
        let right_restrict = if cross2(&right_vector, &view.v2) >= crate::common::EPSILON {
          right_vector
        } else {
          view.v2
        };
        let new_transform = reflection_transform(&e) * transform;

        let new_id = id.append_value(
          NodeData {
            view: Some(Wedge::new(view.apex, left_restrict, right_restrict)),
            label: e.label.clone(),
            transform: new_transform,
          },
          arena,
        );
        cursor.push((new_id, depth + 1));
      }
    }
  }

  /// Returns a boxed slice containing all the words generated by the language.
  /// # Panics
  /// Panics if it does not find a root node, which should not happen as the generator init creates a root node
  #[must_use]
  pub fn list_words(&mut self) -> Box<[String]> {
    let root = self.language.iter_node_ids().nth(0).expect("Cannot find root node");

    if root.child_count(&self.language) == 0 {
      self.generate();
    }

    let mut words: Vec<String> = vec![];
    let mut queue: VecDeque<(NodeId, String)> = VecDeque::new();

    for child in root.children(&self.language) {
      queue.push_back((child, String::new()));
    }

    while let Some((id, prefix)) = queue.pop_front() {
      let label = self.language.get(id).expect("node exists in tree").get().label.clone();
      let mut word = prefix;
      word.push('_');
      word.push_str(&label);

      for child in id.children(&self.language) {
        queue.push_back((child, word.clone()));
      }
      words.push(word);
    }

    words.into_boxed_slice()
  }
}
