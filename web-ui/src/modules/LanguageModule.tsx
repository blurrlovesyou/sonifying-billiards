import React, { useState, useEffect, useRef, useMemo } from 'react';
import './SonificationModule.css';
import { useProjectManager } from '../components/ProjectManager';
import SharedCanvas from '../components/SharedCanvas';
import { Group, Panel, Separator } from "react-resizable-panels";
import { computeTreeLayout } from '../helpers/LanguageHelper';

/**
 * Language Module
 *
 * This is the module for Language Generation and Analysis. In this module, you can:
 * 1. Generate the language based on a configuration, a word length and timeout limit.
 * 2. View the language as an array of words and change the settings of this view.
 * 3. View the language as a tree representation and change the settings of this view.
 * @returns {{ Sidebar: React.FC, Main: React.FC<{ isActive?: boolean }> }} where the sidebar contains the settings and inputs for the language,
 * and the main extends SharedCanvas.tsx, and renders the language representation.
 */




//sidebar changes depending on what polygon is selected (poly1 has different values then poly2)
const Sidebar: React.FC = () => {
  const { //add all setters and consts needed from project manager here
    polygons, selectedPolyId, setSelectedPolyId,
    maxLength, setMaxLength,
    timeLimit, setTimeLimit,
    isGenerating, handleGenerateLanguage,
    searchQuery, setSearchQuery,
    activeTab, setActiveTab,
    filterLength, setFilterLength
  } = useProjectManager();
  const selectedPolygon = polygons.find(p => p.id === selectedPolyId);


  // states for expanding and closing subsections of sidebar
  type OpenSection = 'generate' | 'wordsBlob' | 'tree' | null;
  const [openSection, setOpenSection] = useState<OpenSection>('generate');



  if (!selectedPolygon) {
    return (
      <div className="dummy-sidebar">
        <p className="empty-text" style={{ marginBottom: '20px' }}>No polygon or effect selected...</p>
      </div>
    );
  }

  if (selectedPolygon) {
    return (
      <div className="sidebar-container">
        {/* header row */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 style={{ margin: 0 }}>{selectedPolygon.label}</h2>
          <button onClick={() => setSelectedPolyId(null)} className="btn btn-secondary btn-inline">
            Deselect
          </button>
        </div>

        <div>
          <hr />

          <div id="generationSettings">
            <h4
              role="button" //this tells voic over control that its a button
              tabIndex={0} //this is to allow tabbing interaction
              onClick={() => setOpenSection(openSection === 'generate' ? null : 'generate')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setOpenSection(openSection === 'generate' ? null : 'generate');
                }
              }}
              className="collapsible-header"
            >
              <span className={`arrow ${openSection === "generate" ? 'open' : ''}`}>▶</span>
              Word Generation Settings
            </h4>

            {openSection === "generate" && (
              <div className="section-content" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>

                <div>
                  <label style={{ fontSize: '12px', fontWeight: 'bold' }}>Max Sequence Length (k):</label>
                  <input
                    type="number"
                    min={1}
                    value={maxLength}
                    onChange={(e) => setMaxLength(parseInt(e.target.value, 10))}
                    style={{ width: '100%', padding: '4px', marginTop: '4px' }}
                  />
                </div>

                <div>
                  <label style={{ fontSize: '12px', fontWeight: 'bold' }}>Time Limit (ms):</label>
                  <input
                    type="number"
                    min={1}
                    value={timeLimit}
                    onChange={(e) => setTimeLimit(parseInt(e.target.value, 10))}
                    style={{ width: '100%', padding: '4px', marginTop: '4px' }}
                  />
                </div>

                <div>
                  <label style={{ fontSize: '13px', color: '#ccc', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    Filter by Length:
                    <input
                      type="number"
                      min={0}
                      value={filterLength === 0 ? '' : filterLength}
                      placeholder="All"
                      onChange={e => {
                        const val = parseInt(e.target.value, 10);
                        setFilterLength(isNaN(val) || val <= 0 ? 0 : val);
                      }}
                      style={{
                        width: '60px',
                        padding: '4px 6px',
                        fontSize: '13px',
                        backgroundColor: '#222',
                        color: '#fff',
                        border: '1px solid #555',
                        borderRadius: '4px'
                      }}
                    />
                  </label>
                </div>

                <button
                  className="btn btn-primary"
                  onClick={handleGenerateLanguage}
                  disabled={isGenerating}
                  style={{ marginTop: '8px' }}
                >
                  {isGenerating ? "Generating..." : "Generate Language"}
                </button>

              </div>
            )}

            <hr />
          </div>

          <div id="wordBlobSettings">
            <h4
              role="button" //this tells voic over control that its a button
              tabIndex={0} //this is to allow tabbing interaction
              onClick={() => setOpenSection(openSection === 'wordsBlob' ? null : 'wordsBlob')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setOpenSection(openSection === 'wordsBlob' ? null : 'wordsBlob');
                }
              }}
              className="collapsible-header"
            >
              <span className={`arrow ${openSection === "wordsBlob" ? 'open' : ''}`}>▶</span>
              Word Display Settings
            </h4>

            {openSection === "wordsBlob" && (
              <div className="section-content" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>

                <div>
                  <label style={{ fontSize: '12px', fontWeight: 'bold' }}>Filter Substring:</label>
                  <input
                    type="text"
                    placeholder="e.g. ABA"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    style={{ width: '100%', padding: '4px', marginTop: '4px', textTransform: 'uppercase' }}
                  />
                </div>

                <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
                  <button
                    className={`btn ${activeTab === 'list' ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => setActiveTab('list')}
                    style={{ flex: 1 }}
                  >
                    List View
                  </button>
                  <button
                    className={`btn ${activeTab === 'tree' ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => setActiveTab('tree')}
                    style={{ flex: 1 }}
                  >
                    Tree View
                  </button>
                </div>

              </div>
            )}

            <hr />
          </div>



        </div>
      </div>
    );
  }
};


/*<div id="treeSettings">
            <h4
              role="button" //this tells voic over control that its a button
              tabIndex={0} //this is to allow tabbing interaction
              onClick={() => setOpenSection(openSection === 'tree' ? null : 'tree')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setOpenSection(openSection === 'tree' ? null : 'tree');
                }
              }}
              className="collapsible-header"
            >
              <span className={`arrow ${openSection === "tree" ? 'open' : ''}`}>▶</span>
              Tree Graph Settings
            </h4>

            {openSection === "tree" && (
              <div className="section-content">
                put all input fields and buttons here...
              </div>
            )}

            <hr />
          </div> */

/**
 * This main integrates a resizable viewport split that has the original canvas and language analysis graphs
 * @param root0 - root
 * @param root0.isActive - true when this module is selected, false otherwise
 * @returns main canvas component for the module
 */
const Main: React.FC<{ isActive?: boolean }> = ({ isActive = true }) => {
  const isActiveRef = useRef(isActive);
  useEffect(() => { isActiveRef.current = isActive; }, [isActive]);
  const {
    setSelectedPolyId,
    generatedWords,
    searchQuery,
    activeTab,
    filterLength
  } = useProjectManager();


  // states for performance tree mode
  const [requestedFormat, setRequestedFormat] = useState<'svg' | 'text'>('text');
  const [textTreeFormat, setTextTreeFormat] = useState<'raw' | 'visual'>('raw');
  const [treeMaxItems, setTreeMaxItems] = useState<number>(15000);

  // SVG pan/zoom states
  const [transform, setTransform] = useState({ x: 50, y: 50, scale: 1 });
  const [isPanning, setIsPanning] = useState(false);
  const [startPan, setStartPan] = useState({ x: 0, y: 0 });

  // states for list formats, helps with performance/looks
  const [listFormat, setListFormat] = useState<'raw' | 'box'>('raw');
  const [listMaxItems, setListMaxItems] = useState<number>(50000);
  const [copied, setCopied] = useState(false);



  const handleCopy = () => {
    navigator.clipboard.writeText(filteredWords.join(', '));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    const blob = new Blob([filteredWords.join(', ')], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'generated_language.txt';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const filteredWords = useMemo(() => {
    if (!generatedWords) return [];

    // transform all numbers into alphabetical strings
    const alphabeticalWords = generatedWords.map(word => {
      const chars = word.split('_').filter(Boolean);
      if (chars.length === 0) return word;

      return chars.map(char => {
        const num = parseInt(char, 10);
        return isNaN(num) ? char : String.fromCharCode(65 + num);
      }).join('');
    });

    // check for k length filtering
    let result = alphabeticalWords;
    if (filterLength > 0) {
      result = result.filter(w => w.length === filterLength);
    }

    // apply the search filter so users can successfully search for substrings
    const query = searchQuery.toUpperCase().trim();
    if (!query) return result;

    return result.filter(w => w.includes(query));
  }, [generatedWords, searchQuery]);

  // check if the words are too intensive for the representations
  const renderedTreeWordCount = Math.min(filteredWords.length, treeMaxItems);
  const maxSvgWords = 2000;
  const isSvgAllowed = renderedTreeWordCount <= maxSvgWords;
  const treeFormat = (requestedFormat === 'svg' && isSvgAllowed) ? 'svg' : 'text';

  // compute tree nodes using logic from the helper
  const localTreeNodes = useMemo(() => {
    if (activeTab !== 'tree' || filteredWords.length === 0 || !isSvgAllowed) {
      return [];
    }
    // pass cut off list to the helper
    const wordsToProcess = filteredWords.slice(0, treeMaxItems);
    return computeTreeLayout(wordsToProcess);
  }, [filteredWords, activeTab, treeFormat, isSvgAllowed, treeMaxItems]);

  // performance tree generator
  const rawAsciiTree = useMemo(() => {
    if (activeTab !== 'tree' || treeFormat !== 'text' || textTreeFormat !== 'raw' || filteredWords.length === 0) {
      return '';
    }

    // safeguard
    const isTruncated = filteredWords.length > treeMaxItems;
    const wordsToProcess = isTruncated ? filteredWords.slice(0, treeMaxItems) : filteredWords;

    // build tree
    const root: any = {};
    wordsToProcess.forEach(word => {
      let current = root;
      for (const char of word) {
        if (!current[char]) current[char] = {};
        current = current[char];
      }
      current['_end'] = true;
    });

    // declare array buffer
    const lines: string[] = [];

    if (isTruncated) {
      lines.push(`================================================================`);
      lines.push(` WARNING: Output truncated to first ${treeMaxItems} words.`);
      lines.push(` Total words generated: ${filteredWords.length}`);
      lines.push(`================================================================\n`);
    }

    const traverse = (node: any, char: string, prefix: string, isLast: boolean, isRoot: boolean) => {
      if (!isRoot) {
        const nodeStr = char + (node['_end'] ? ' [END]' : '');
        lines.push(prefix + (isLast ? '└── ' : '├── ') + nodeStr);
      } else {
        lines.push('R');
      }

      const children = Object.keys(node).filter(k => k !== '_end');
      const newPrefix = isRoot ? '' : prefix + (isLast ? '    ' : '│   ');

      children.forEach((childChar, index) => {
        const isLastChild = index === children.length - 1;
        traverse(node[childChar], childChar, newPrefix, isLastChild, false);
      });
    };

    traverse(root, 'R', '', true, true);

    // join once at the end
    return lines.join('\n');
  }, [filteredWords, activeTab, treeFormat, textTreeFormat]);


  // function here, since it directly returns react components, and is untestable with unit testing
  const renderTextTree = (words: string[]) => {
    const root: any = {};
    words.forEach(word => {
      let current = root;
      for (const char of word) {
        if (!current[char]) current[char] = {};
        current = current[char];
      }
      current['_end'] = true;
    });

    const renderLevel = (node: any, char: string, path: string) => {
      const children = Object.keys(node).filter(k => k !== '_end');
      const isEnd = node['_end'];
      return (
        <div key={path} style={{
          marginLeft: path === 'root' ? '0' : '24px',
          borderLeft: path === 'root' ? 'none' : '1px dashed #404040',
          paddingLeft: path === 'root' ? '0' : '12px',
          marginTop: '6px'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span
              title={isEnd ? "Valid Word Ending" : "Path Node"}
              style={{
                display: 'inline-block',
                width: '28px', height: '28px',
                lineHeight: '28px', textAlign: 'center',
                backgroundColor: isEnd ? '#2e7d32' : '#333',
                color: '#fff', borderRadius: '4px',
                fontFamily: 'monospace', fontWeight: 'bold'
              }}>
              {char === '' ? 'R' : char}
            </span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {children.map(c => renderLevel(node[c], c, path + c))}
          </div>
        </div>
      );
    };

    return renderLevel(root, '', 'root');
  };


  return (
    <div className="main-viewport-container">
      <Group orientation="vertical">
        <Panel defaultSize={'50'} minSize={'25'} maxSize={'75'}>
          <div className="canvas-panel-wrapper">
            <SharedCanvas
              onPolyClick={(id) => { setSelectedPolyId(id) }} />
            {/*select polygon when clicked on konva view*/}
          </div>
        </Panel>

        <Separator className="panel-resizer-horizontal" />

        <Panel>
          <div className="mixer-board-chassis" id="mixingRack">
            <Group orientation="horizontal">

              <div style={{ width: '100%', height: '100%', overflow: 'hidden', display: 'flex', flexDirection: 'column', padding: '20px' }}>

                {/* toolbar for tree view */}
                {activeTab === 'tree' && filteredWords.length > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px', gap: '8px', flexWrap: 'wrap' }}>

                    {/* left: format toggles for text mode */}
                    <div>
                      {treeFormat === 'text' && (
                        <div style={{ display: 'flex' }}>
                          <button
                            className={`btn ${textTreeFormat === 'raw' ? 'btn-primary' : 'btn-secondary'}`}
                            onClick={() => setTextTreeFormat('raw')}
                            style={{ fontSize: '12px', padding: '4px 8px', borderRight: 'none', borderRadius: '4px 0 0 4px' }}
                          >
                            Raw ASCII (Fast)
                          </button>
                          <button
                            className={`btn ${textTreeFormat === 'visual' ? 'btn-primary' : 'btn-secondary'}`}
                            onClick={() => setTextTreeFormat('visual')}
                            style={{ fontSize: '12px', padding: '4px 8px', borderRadius: '0 4px 4px 0' }}
                          >
                            Visual Elements
                          </button>
                        </div>
                      )}
                    </div>

                    <label style={{ fontSize: '12px', color: '#ccc', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      Render Limit:
                      <input
                        type="number"
                        min={1}
                        value={treeMaxItems}
                        onChange={e => setTreeMaxItems(Math.max(1, parseInt(e.target.value, 10) || 1))}
                        style={{ width: '70px', padding: '2px 4px', fontSize: '12px', backgroundColor: '#222', color: '#fff', border: '1px solid #555', borderRadius: '4px' }}
                      />
                    </label>

                    {/* right: main format toggle and recenter button */}
                    <div style={{ width: '250px', display: 'flex', justifyContent: 'flex-start' }}>
                      {treeFormat === 'svg' && (
                        <button
                          className="btn btn-secondary"
                          onClick={() => setTransform({ x: 50, y: 50, scale: 1 })}
                          style={{ fontSize: '12px', padding: '4px 8px' }}
                        >
                          Recenter Tree
                        </button>
                      )}
                      <button
                        className="btn btn-secondary"
                        onClick={() => setRequestedFormat(f => f === 'svg' ? 'text' : 'svg')}
                        disabled={!isSvgAllowed && treeFormat === 'text'}
                        title={!isSvgAllowed ? `SVG view disabled. Tree is too large (> ${maxSvgWords} words).` : ''}
                        style={{
                          fontSize: '12px',
                          padding: '4px 8px',
                          opacity: (!isSvgAllowed && treeFormat === 'text') ? 0.5 : 1,
                          cursor: (!isSvgAllowed && treeFormat === 'text') ? 'not-allowed' : 'pointer'
                        }}
                      >
                        Toggle to {treeFormat === 'svg' ? 'Text' : 'SVG'} View
                      </button>
                    </div>
                  </div>
                )}

                <div style={{ flex: 1, overflow: 'auto', position: 'relative' }}>
                  <div id="langMessage" style={{ display: "none", color: '#666', textAlign: 'center', width: '100%', marginTop: '20px' }}>
                    Language generation is not supported for non-convex polygons.
                  </div>   
                  {filteredWords.length === 0 ? (
                    <div style={{ color: '#666', textAlign: 'center', width: '100%', marginTop: '20px' }}>
                      No language generated for the current configuration.
                    </div>
                  ) : activeTab === 'list' ? (
                    <div id="langDisplay" style={{ display: 'flex', flexDirection: 'column', width: '100%', height: '100%' }}>
                      {/* toolbar for list view */}
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px', gap: '8px', flexWrap: 'wrap' }}>
                        <div style={{ display: 'flex' }}>
                          <button
                            className={`btn ${listFormat === 'raw' ? 'btn-primary' : 'btn-secondary'}`}
                            onClick={() => setListFormat('raw')}
                            style={{ fontSize: '12px', padding: '4px 8px', borderRight: 'none', borderRadius: '4px 0 0 4px' }}
                          >
                          Raw Text (Fast)
                          </button>
                          <button
                            className={`btn ${listFormat === 'box' ? 'btn-primary' : 'btn-secondary'}`}
                            onClick={() => setListFormat('box')}
                            style={{ fontSize: '12px', padding: '4px 8px', borderRadius: '0 4px 4px 0' }}
                          >
                          Individual Boxes
                          </button>
                        </div>
                        <label style={{ fontSize: '12px', color: '#ccc', display: 'flex', alignItems: 'center', gap: '6px' }}>
                          Render Limit:
                          <input
                            type="number"
                            min={1}
                            value={listMaxItems}
                            onChange={e => setListMaxItems(Math.max(1, parseInt(e.target.value, 10) || 1))}
                            style={{ width: '70px', padding: '2px 4px', fontSize: '12px', backgroundColor: '#222', color: '#fff', border: '1px solid #555', borderRadius: '4px' }}
                          />
                        </label>
                        <div style={{ display: 'flex', gap: '8px' }}>
                          <button className="btn btn-secondary" onClick={handleCopy} style={{ fontSize: '12px', padding: '4px 8px' }}>
                            {copied ? 'Copied!' : 'Copy to Clipboard'}
                          </button>
                          <button className="btn btn-secondary" onClick={handleDownload} style={{ fontSize: '12px', padding: '4px 8px' }}>
                          Download .txt
                          </button>
                        </div>
                      </div>

                      {/* content */}
                      {filteredWords.length > listMaxItems && (
                        <div style={{ width: '100%', padding: '6px 8px', backgroundColor: '#333', color: '#bbb', borderLeft: '3px solid #ff9800', marginBottom: '8px', fontSize: '12px' }}>
                        Showing first {listMaxItems} of {filteredWords.length} total generated words.
                        </div>
                      )}
                      {listFormat === 'raw' ? (
                        <textarea
                          readOnly
                          value={filteredWords.join(', ')}
                          style={{
                            flex: 1, width: '100%', minHeight: '300px', backgroundColor: '#111', color: '#eee',
                            padding: '10px', borderRadius: '4px', border: '1px solid #333',
                            fontFamily: 'monospace', fontSize: '14px', resize: 'none', outline: 'none'
                          }}
                        />
                      ) : (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignContent: 'flex-start', width: '100%' }}>
                          {filteredWords.slice(0, listMaxItems).map((word, idx) => (
                            <span
                              key={idx}
                              style={{
                                backgroundColor: '#333', color: '#eee', padding: '4px 8px',
                                borderRadius: '4px', fontFamily: 'monospace', fontSize: '14px'
                              }}
                            >
                              {word}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                  ) : treeFormat === 'text' ? (

                    <div style={{ padding: '0px', height: '100%', display: 'flex', flexDirection: 'column' }}>
                      {textTreeFormat === 'raw' ? (
                        <textarea
                          readOnly
                          value={rawAsciiTree}
                          wrap="off"
                          style={{
                            flex: 1, width: '100%', minHeight: '300px', backgroundColor: '#111', color: '#eee',
                            padding: '15px', borderRadius: '4px', border: '1px solid #333',
                            fontFamily: 'monospace', fontSize: '14px', resize: 'none', outline: 'none',
                            whiteSpace: 'pre', overflow: 'auto'
                          }}
                        />
                      ) : (
                        <div style={{ padding: '10px' }}>
                          {filteredWords.length > 1500 && (
                            <div style={{ width: '100%', padding: '8px', backgroundColor: 'rgba(255, 152, 0, 0.1)', color: '#ff9800', border: '1px solid #ff9800', borderRadius: '4px', marginBottom: '8px', fontSize: '12px' }}>
                              <strong>Warning:</strong> Rendering a large visual tree may cause lag. Switch to Raw ASCII mode for maximum performance. Keep the render limit low when using Visual mode.
                            </div>
                          )}
                          {renderTextTree(filteredWords)}
                        </div>
                      )}
                    </div>
                  ) : (

                    <div
                      style={{
                        width: '100%', height: '100%',
                        minHeight: '300px', backgroundColor: '#111',
                        borderRadius: '8px', overflow: 'hidden',
                        cursor: isPanning ? 'grabbing' : 'grab'
                      }}
                      onMouseDown={(e) => {
                        setIsPanning(true);
                        setStartPan({ x: e.clientX - transform.x, y: e.clientY - transform.y });
                      }}
                      onMouseMove={(e) => {
                        if (!isPanning) return;
                        setTransform(p => ({ ...p, x: e.clientX - startPan.x, y: e.clientY - startPan.y }));
                      }}
                      onMouseUp={() => setIsPanning(false)}
                      onMouseLeave={() => setIsPanning(false)}
                      onWheel={(e) => {
                        e.stopPropagation();

                        const scaleAdj = e.deltaY > 0 ? 0.9 : 1.1;
                        const newScale = Math.max(0.1, Math.min(transform.scale * scaleAdj, 5));

                        const rect = e.currentTarget.getBoundingClientRect();
                        const mouseX = e.clientX - rect.left;
                        const mouseY = e.clientY - rect.top;

                        setTransform(p => ({
                          x: mouseX - (mouseX - p.x) * scaleAdj,
                          y: mouseY - (mouseY - p.y) * scaleAdj,
                          scale: newScale
                        }));
                      }}
                    >
                      <svg width="100%" height="100%" style={{ pointerEvents: 'none' }}>
                        <g transform={`translate(${transform.x}, ${transform.y}) scale(${transform.scale})`}>
                          {/* edges */}
                          {localTreeNodes.map(node => {
                            if (node.px === undefined || node.py === undefined) return null;
                            return (
                              <path
                                key={`edge-${node.id}`}
                                d={`M ${node.px} ${node.py} C ${node.px + 40} ${node.py}, ${node.x - 40} ${node.y}, ${node.x} ${node.y}`}
                                fill="none"
                                stroke="#555"
                                strokeWidth="2"
                                strokeDasharray={node.isEnd ? "" : "4 4"}
                              />
                            );
                          })}
                          {/* nodes */}
                          {localTreeNodes.map(node => (
                            <g key={`node-${node.id}`} transform={`translate(${node.x}, ${node.y})`}>
                              <circle
                                r="15"
                                fill={node.isEnd ? "#2e7d32" : "#424242"}
                                stroke={node.isEnd ? "#4caf50" : "#757575"}
                                strokeWidth="2"
                              />
                              <text textAnchor="middle" dy="4" fill="white" fontSize="12px" fontFamily="monospace">
                                {node.char}
                              </text>
                            </g>
                          ))}
                        </g>
                      </svg>
                    </div>
                  )}
                </div>
              </div>

            </Group>
          </div>
        </Panel>
      </Group>
    </div>
  );
};

export default { Sidebar, Main };
