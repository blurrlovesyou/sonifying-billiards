import React from 'react';
import SonificationModule from './modules/SonificationModule';
import PolygonEditorModule from './modules/PolygonEditorModule';
import LanguageModule from './modules/LanguageModule';


/**
 * Module Registry
 *
 * Keeps track of all Modules and what interface modules should follow
 * 1. Each module must have an id
 * 2. Each module must have a user friendly descriptive label
 * 3. Each module must have a sidebar component
 * 4. Each module must have a main canvas component (which can use the SharedCanvas instance)
 */

export interface UIModule {
  id: string;
  label: string;
  Sidebar: React.FC<any>;
  Main: React.FC<any>;
}

export const MODULE_LIST: UIModule[] = [
  {
    id: 'PolyEdit',
    label: 'Polygon Editor Module',
    Sidebar: PolygonEditorModule.Sidebar,
    Main: PolygonEditorModule.Main
  },
  {
    id: 'Sonification',
    label: 'Sonification Module',
    Sidebar: SonificationModule.Sidebar,
    Main: SonificationModule.Main
  },
  {
    id: 'Language',
    label: 'Language Module',
    Sidebar: LanguageModule.Sidebar,
    Main: LanguageModule.Main
  },


  //add new modules here like this:
  //{id: 'lan-anal', label: 'Language Analysis', Sidebar: LanguageAnalysisModule.Sidebar, Main: LanguageAnalysisModule.Main}
];
