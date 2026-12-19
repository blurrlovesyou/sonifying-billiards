import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'
import stylistic from '@stylistic/eslint-plugin'
import jsdoc from 'eslint-plugin-jsdoc'
import unusedImports from 'eslint-plugin-unused-imports'
import typescriptParser from '@typescript-eslint/parser';

export default defineConfig([
  globalIgnores(['dist']),

  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      jsdoc.configs['flat/recommended-typescript'],
    ],

    plugins: {
      '@stylistic': stylistic,
      jsdoc,
      'unused-imports': unusedImports,
    },

    languageOptions: {
      globals: globals.browser,
      parser: typescriptParser,    
      parserOptions: {
        ecmaVersion: 2020,
        sourceType: 'module',
        ecmaFeatures: {
          jsx: true
        }},
    },

    rules: {
      // complexity rules
      'max-params': ['error', 8],
      complexity: ['warn', 10],
      'max-lines-per-function': ['warn', { max: 150 }],

      // style rules
      indent: ['error', 2],
      camelcase: ['error', { properties: 'always' }],
      'no-trailing-spaces': 'error',

      // unused imports
      'unused-imports/no-unused-imports': 'warn',

      'unused-imports/no-unused-vars': [
        'warn',
        {
          vars: 'all',
          args: 'after-used',
          varsIgnorePattern: '^_',
          argsIgnorePattern: '^_',
        },
      ],

      // jsdoc
      'jsdoc/require-jsdoc': [
        'warn',
        {
          require: {
            FunctionDeclaration: true,
            MethodDefinition: true,
            ClassDeclaration: true,
          },
        },
      ],
    },
  },
])

//No tests (as in it does not check for tests)xx
//Checks for unused imports 
//Gives warning for missing docs if they are not the main method.xxx
//Maximum method length is 150 lines (more because of react components and such, but we can change this later if we want to be more strict or less or even remove it really)xx
//Maximum cyclomatic complexity is 10xx
//Checks for camelCase method and local variable names and uppercase Class namesxx
//Checks for correct indentation for opening and closing curly bracesxx
// e.g: public void whateverMethod(){
//         code;
//      }
// Maximum 8 parameters per methodxx
// Maximum line length is 150xx
// Checks for trailing whitespacexx
