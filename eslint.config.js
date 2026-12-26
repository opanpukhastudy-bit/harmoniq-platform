import stylistic from '@stylistic/eslint-plugin';

export default [
    {
        ignores: ['node_modules/**', '**/dist/**', 'coverage/**', 'data/**', 'frontend/public/**'],
    },
    {
        files: ['**/*.{js,jsx}'],

        languageOptions: {
            ecmaVersion: 'latest',
            sourceType: 'module',
            parserOptions: {
                ecmaFeatures: {
                    jsx: true,
                },
            },
        },

        plugins: {
            '@stylistic': stylistic,
        },

        rules: {
            curly: ['error', 'all'],

            '@stylistic/padding-line-between-statements': [
                'error',

                { blankLine: 'always', prev: 'import', next: '*' },
                { blankLine: 'any', prev: 'import', next: 'import' },

                { blankLine: 'always', prev: '*', next: ['const', 'let', 'var'] },
                { blankLine: 'always', prev: ['const', 'let', 'var'], next: '*' },
                {
                    blankLine: 'any',
                    prev: ['const', 'let', 'var'],
                    next: ['const', 'let', 'var'],
                },

                { blankLine: 'always', prev: '*', next: 'if' },
                { blankLine: 'always', prev: 'if', next: '*' },

                { blankLine: 'always', prev: '*', next: ['for', 'while', 'do'] },
                { blankLine: 'always', prev: ['for', 'while', 'do'], next: '*' },

                { blankLine: 'always', prev: '*', next: ['return', 'throw'] },

                { blankLine: 'always', prev: '*', next: 'block-like' },
                { blankLine: 'always', prev: 'block-like', next: '*' },

                { blankLine: 'always', prev: '*', next: 'function' },
                { blankLine: 'always', prev: 'function', next: '*' },

                { blankLine: 'always', prev: '*', next: 'multiline-expression' },
                { blankLine: 'always', prev: 'multiline-expression', next: '*' },
            ],
        },
    },
];
