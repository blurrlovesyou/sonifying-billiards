export type LayoutNode = {
  id: string;
  char: string;
  isEnd: boolean;
  children: LayoutNode[];
  x: number;
  y: number;
  px?: number;
  py?: number;
  height: number;
};

/**
 * Builds a tree from an array of words
 * @param words - array of words from language generator
 * @returns - array of LayoutNode objects
 */
const computeTreeLayout = (words: string[]): LayoutNode[] => {
  if (words.length === 0) return [];

  const root: LayoutNode = { id: 'root', char: 'R', isEnd: false, children: [], x: 0, y: 0, height: 0 };
  const map = new Map<string, LayoutNode>();
  map.set('root', root);

  // build tree object
  words.forEach(word => {
    let currentPath = 'root';
    let currentObj = root;
    for (const char of word) {
      const nextPath = currentPath + '-' + char;
      let nextObj = map.get(nextPath);
      if (!nextObj) {
        nextObj = { id: nextPath, char, isEnd: false, children: [], x: 0, y: 0, height: 0 };
        map.set(nextPath, nextObj);
        currentObj.children.push(nextObj);
      }
      currentObj = nextObj;
      currentPath = nextPath;
    }
    currentObj.isEnd = true;
  });

  // space parameters
  const X_SPACING = 80;
  const Y_SPACING = 40;

  // postorder traversal to calculate needed vertical space per branch
  const calcHeight = (n: LayoutNode) => {
    if (n.children.length === 0) {
      n.height = Y_SPACING;
      return Y_SPACING;
    }
    n.height = n.children.reduce((acc, c) => acc + calcHeight(c), 0);
    return n.height;
  };
  calcHeight(root);

  // preorder traversal to assign actual coordinates based on heights
  const assignCoords = (n: LayoutNode, x: number, yStart: number, px?: number, py?: number) => {
    n.x = x;
    n.y = yStart + (n.height / 2);
    n.px = px;
    n.py = py;

    let cy = yStart;
    n.children.forEach(c => {
      assignCoords(c, x + X_SPACING, cy, n.x, n.y);
      cy += c.height;
    });
  };
  assignCoords(root, 0, 0);

  // flatten to 1d array
  const flat: LayoutNode[] = [];
  const flatten = (n: LayoutNode) => {
    flat.push(n);
    n.children.forEach(flatten);
  };
  flatten(root);

  return flat;
};





export { computeTreeLayout};