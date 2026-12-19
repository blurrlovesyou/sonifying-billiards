export interface Point {
  x: number;
  y: number;
}

export interface Polygon {
  id: string;
  label: string;
  description: string; // add way way way more stuff, mabybe even use a different system for polygon storage
  vertices: Point[];
  colour: string;
  isVisible: boolean;
  edgeRenderingSize: number ;
  vertexRenderingSize: number;
  ballRadiusSize: number;
}

//dummy polygons for layout check, (US A MAP LATER)
export const POLYGONS: Polygon[] = [
  /*
  {
    id: 'poly1',
    label: 'Polygon #1',
    description: 'dummy 1',
    vertices: [],
    origin: { x: 0, y: 0 },
    colour: '#2e21e4',
    isVisible: true
  },
  {
    id: 'poly2',
    label: 'Polygon #2',
    description: 'dummy 2',
    vertices: [],
    colour: '#2e21e4',
    isVisible: true
  },
  {
    id: 'poly3',
    label: 'Polygon #3',
    description: `dummytextdummytextdummytextdummytextdummytext
    dummytextdummytextdummytextdummytextdummytext
    dummytextdummytextdummytextdummytextdummytext
    dummytextdummytextdummytextdummytextdummytext
    dummytextdummytextdummytextdummytextdummytext
    dummytextdummytextdummytextdummytextdummytext
    dummytextdummytextdummytextdummytextdummytext
    dummytextdummytextdummytextdummytextdummytext
    dummytextdummytextdummytextdummytextdummytext
    dummytextdummytextdummytextdummytextdummytext
    dummytextdummytextdummytextdummytextdummytext
    dummytextdummytextdummytextdummytextdummytext
    dummytextdummytextdummytextdummytextdummytext
    dummytextdummytextdummytextdummytextdummytext
    dummytextdummytextdummytextdummytextdummytext
    dummytextdummytextdummytextdummytextdummytext
    dummytextdummytextdummytextdummytextdummytext
    dummytextdummytextdummytextdummytextdummytext
    dummytextdummytextdummytextdummytextdummytext
    dummytextdummytextdummytextdummytextdummytext
    dummytextdummytextdummytextdummytextdummytext
    dummytextdummytextdummytextdummytextdummytext
    dummytextdummytextdummytextdummytextdummytext
    dummytextdummytextdummytextdummytextdummytext
    dummytextdummytextdummytextdummytextdummytext
    dummytextdummytextdummytextdummytextdummytext
    dummytextdummytextdummytextdummytextdummytext
    dummytextdummytextdummytextdummytextdummytext
    dummytextdummytextdummytextdummytextdummytext
    dummytextdummytextdummytextdummytextdummytext
    dummytextdummytextdummytextdummytextdummytext
    dummytextdummytextdummytextdummytextdummytext
    dummytextdummytextdummytextdummytextdummytext
    dummytextdummytextdummytextdummytextdummytext
    dummytextdummytextdummytextdummytextdummytext`,
    vertices: [],
    colour: '#2e21e4',
    isVisible: true
  }
    */
];