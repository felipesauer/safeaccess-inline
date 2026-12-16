import { defineAsyncComponent } from 'vue';
import DefaultTheme from 'vitepress/theme';
import type { Theme } from 'vitepress';
import './custom.css';

export default {
    extends: DefaultTheme,
    enhanceApp({ app }) {
        // Loaded on demand so the library is only downloaded on the playground page.
        app.component(
            'Playground',
            defineAsyncComponent(() => import('./Playground.vue')),
        );
    },
} satisfies Theme;
