<script setup lang="ts">
import { computed, ref } from 'vue';
import { Inline } from '@safeaccess/inline';

type Format = {
    label: string;
    sample: string;
    path: string;
    load: (input: string) => ReturnType<typeof Inline.fromJson>;
};

const people = [
    { name: 'Alice', age: 25, role: 'admin', tags: ['a', 'b'] },
    { name: 'Bob', age: 17, role: 'user', tags: ['c'] },
    { name: 'Carol', age: 30, role: 'admin' },
];

const formats: Record<string, Format> = {
    json: {
        label: 'JSON',
        sample: JSON.stringify({ users: people }, null, 2),
        path: 'users[?age>18].name',
        load: (s) => Inline.fromJson(s),
    },
    yaml: {
        label: 'YAML',
        sample: 'database:\n  host: localhost\n  port: 5432\nreplicas:\n  - host: r1\n  - host: r2\n',
        path: 'replicas.*.host',
        load: (s) => Inline.fromYaml(s),
    },
    toml: {
        label: 'TOML',
        sample: '[database]\nhost = "localhost"\nport = 5432\n\n[[servers]]\nname = "alpha"\n\n[[servers]]\nname = "beta"\n',
        path: 'servers[::-1].name',
        load: (s) => Inline.fromToml(s),
    },
    xml: {
        label: 'XML',
        sample: '<config>\n  <database>\n    <host>localhost</host>\n    <port>5432</port>\n  </database>\n</config>\n',
        path: 'database.host',
        load: (s) => Inline.fromXml(s),
    },
    ini: {
        label: 'INI',
        sample: 'debug=true\n\n[database]\nhost=localhost\nport=5432\n',
        path: 'database',
        load: (s) => Inline.fromIni(s),
    },
    env: {
        label: 'ENV',
        sample: 'APP_NAME="My App"\nAPP_DEBUG=true\nDB_HOST=localhost\n',
        path: 'APP_NAME',
        load: (s) => Inline.fromEnv(s),
    },
    ndjson: {
        label: 'NDJSON',
        sample: people.map((p) => JSON.stringify(p)).join('\n'),
        path: '*.{name, age}',
        load: (s) => Inline.fromNdjson(s),
    },
    csv: {
        label: 'CSV',
        sample: 'name,age,city\nAlice,30,Porto\nBob,25,Lisbon\n',
        path: '[?city=="Lisbon"].name',
        load: (s) => Inline.fromCsv(s),
    },
};

const format = ref('json');
const input = ref(formats.json.sample);
const path = ref(formats.json.path);

function pick(key: string): void {
    format.value = key;
    input.value = formats[key].sample;
    path.value = formats[key].path;
}

function tryHostile(): void {
    format.value = 'json';
    input.value = '{\n  "user": { "name": "Mallory" },\n  "__proto__": { "isAdmin": true }\n}\n';
    path.value = 'user.name';
}

const outcome = computed(() => {
    try {
        const accessor = formats[format.value].load(input.value);
        const value = path.value.trim() === '' ? accessor.all() : accessor.get(path.value);
        return { ok: true, text: JSON.stringify(value, null, 2) ?? 'undefined' };
    } catch (e) {
        const name = e instanceof Error ? e.name : 'Error';
        const message = e instanceof Error ? e.message : String(e);
        return { ok: false, text: `${name}: ${message}` };
    }
});
</script>

<template>
    <div class="playground">
        <div class="row">
            <label class="field">
                <span>Format</span>
                <select :value="format" @change="pick(($event.target as HTMLSelectElement).value)">
                    <option v-for="(f, key) in formats" :key="key" :value="key">
                        {{ f.label }}
                    </option>
                </select>
            </label>
            <button type="button" class="hostile" @click="tryHostile">Try a hostile payload</button>
        </div>

        <label class="field">
            <span>Input</span>
            <textarea v-model="input" rows="10" spellcheck="false"></textarea>
        </label>

        <label class="field">
            <span>Path (leave empty for <code>all()</code>)</span>
            <input v-model="path" type="text" spellcheck="false" autocomplete="off" />
        </label>

        <div class="result" :class="outcome.ok ? 'valid' : 'invalid'">
            <p class="verdict">{{ outcome.ok ? 'Result' : 'Exception' }}</p>
            <pre>{{ outcome.text }}</pre>
        </div>
    </div>
</template>

<style scoped>
.playground {
    display: grid;
    gap: 14px;
    margin-top: 16px;
}
.row {
    display: flex;
    gap: 12px;
    align-items: end;
    flex-wrap: wrap;
}
.field {
    display: grid;
    gap: 4px;
    font-weight: 500;
}
.field select,
.field input,
.field textarea {
    padding: 8px 10px;
    border: 1px solid var(--vp-c-divider);
    border-radius: 8px;
    background: var(--vp-c-bg-soft);
    color: var(--vp-c-text-1);
    font-family: var(--vp-font-family-mono);
    font-size: 14px;
}
.hostile {
    padding: 8px 14px;
    border-radius: 8px;
    border: 1px solid var(--vp-c-brand-1);
    color: var(--vp-c-brand-1);
    font-weight: 500;
}
.hostile:hover {
    background: var(--vp-c-brand-soft);
}
.result {
    border-radius: 8px;
    padding: 12px 16px;
    border: 1px solid var(--vp-c-divider);
}
.result.valid {
    border-color: var(--vp-c-green-2);
    background: var(--vp-c-green-soft);
}
.result.invalid {
    border-color: var(--vp-c-red-2);
    background: var(--vp-c-red-soft);
}
.verdict {
    margin: 0 0 8px;
    font-weight: 600;
}
pre {
    margin: 0;
    white-space: pre-wrap;
    word-break: break-word;
    font-family: var(--vp-font-family-mono);
    font-size: 13px;
}
</style>
