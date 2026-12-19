import { describe, it, expect } from 'vitest';
import { computeTreeLayout } from '../helpers/LanguageHelper.tsx';

describe('computeTreeLayout', () => {
  it('returns an empty array when given an empty array of words', () => {
    expect(computeTreeLayout([])).toEqual([]);
  });

  it('creates a correct tree for a single word', () => {
    const result = computeTreeLayout(['cat']);

    // should have root + 3 characters = 4 nodes
    expect(result).toHaveLength(4);

    // root
    expect(result[0]).toMatchObject({
      id: 'root',
      char: 'R',
      isEnd: false,
      x: 0,
      y: 20,
      height: 40,
    });

    // c node
    expect(result[1]).toMatchObject({
      id: 'root-c',
      char: 'c',
      isEnd: false,
      x: 80,
      y: 20,
      px: 0,
      py: 20,
    });

    // t node (end of word)
    expect(result[3]).toMatchObject({
      id: 'root-c-a-t',
      char: 't',
      isEnd: true,
      x: 240, 
    });
  });

  it('shares nodes for words with common prefixes', () => {
    const result = computeTreeLayout(['car', 'cat']);
    
    
    expect(result).toHaveLength(5);

    const ids = result.map(n => n.id);
    expect(ids).toContain('root');
    expect(ids).toContain('root-c');
    expect(ids).toContain('root-c-a');
    expect(ids).toContain('root-c-a-r');
    expect(ids).toContain('root-c-a-t');
  });

  it('calculates heights and y coordinates correctly for branches', () => {
    // 2 branches direct from root
    const result = computeTreeLayout(['a', 'b']);
    
    const root = result.find(n => n.id === 'root');
    const nodeA = result.find(n => n.id === 'root-a');
    const nodeB = result.find(n => n.id === 'root-b');

     
    expect(root?.height).toBe(80);
    expect(root?.y).toBe(40); 

    // node a is first
    expect(nodeA?.height).toBe(40);
    expect(nodeA?.y).toBe(20);

    // node b is second
    expect(nodeB?.height).toBe(40);
    expect(nodeB?.y).toBe(60); 
  });

  it('sets isEnd correctly, even when a word is a prefix of another word', () => {
    const result = computeTreeLayout(['an', 'ant']);
    
    const nodeN = result.find(n => n.id === 'root-a-n');
    const nodeT = result.find(n => n.id === 'root-a-n-t');

    expect(nodeN?.isEnd).toBe(true);
    
    expect(nodeT?.isEnd).toBe(true);
  });

  it('keeps correct parent/child references in the flat array', () => {
    const result = computeTreeLayout(['hi']);
    
    const root = result.find(n => n.id === 'root');
    const nodeH = result.find(n => n.id === 'root-h');
    const nodeI = result.find(n => n.id === 'root-h-i');

    expect(root?.children).toHaveLength(1);
    expect(root?.children[0]).toBe(nodeH);
    
    expect(nodeH?.children).toHaveLength(1);
    expect(nodeH?.children[0]).toBe(nodeI);
    
    expect(nodeI?.children).toHaveLength(0);
  });
});