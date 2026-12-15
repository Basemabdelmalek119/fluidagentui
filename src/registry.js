export function createRegistryVerifier(identities, { nodeAttribute = 'data-figma-node', keyAttribute = 'data-figma-key' } = {}) {
  if (![nodeAttribute, keyAttribute].every(name => /^data-[a-z][a-z0-9-]*$/.test(name))) {
    throw new Error('Registry attributes must be data attributes.');
  }
  const registered = new Set(identities.map(([node, key]) => JSON.stringify([node, key])));
  const pair = new RegExp(' ' + nodeAttribute + '="([^"]+)"\\s+' + keyAttribute + '="([^"]+)"');
  const controls = new Set(['a', 'button', 'input', 'select', 'textarea', 'img', 'progress', 'summary']);
  const controlRole = /\brole\s*=\s*["']?(?:button|checkbox|combobox|link|progressbar|radio|slider|spinbutton|switch|tab)(?=["'\s>])/i;
  return (html, { component } = {}) => {
    let registeredCount = 0;
    for (const match of html.matchAll(/<([a-z][\w-]*)\b[^>]*>/gi)) {
      const [tag, element] = match;
      const identity = pair.exec(tag);
      if ((tag.includes(' ' + nodeAttribute + '=') || tag.includes(' ' + keyAttribute + '=')) &&
          (!identity || !registered.has(JSON.stringify(identity.slice(1))))) {
        throw new Error('The rendered component is outside the active DLS registry.');
      }
      if (identity) registeredCount++;
      if ((controls.has(element.toLowerCase()) || controlRole.test(tag)) && !identity) {
        const start = match.index;
        const labelStart = html.lastIndexOf('<label', start);
        const labelEnd = labelStart < 0 ? -1 : html.indexOf('>', labelStart);
        const parent = labelEnd < 0 ? '' : html.slice(labelStart, labelEnd + 1);
        if (element !== 'input' || !/\btype="(?:file|radio|checkbox)"/.test(tag) ||
            !/^<label\b[^>]*>$/.test(parent) || !pair.test(parent)) {
          throw new Error('The active DLS did not register the rendered ' + element + '.');
        }
      }
    }
    if (component && !registeredCount) throw new Error('The active DLS did not register ' + component + '.');
  };
}

export function renderVerifiedComponent(adapter, name, ...args) {
  const renderer = adapter.components?.[name];
  if (typeof renderer !== 'function') throw new Error('Missing DLS component: ' + name);
  const markup = renderer.apply(adapter.components, args);
  if (typeof markup !== 'string') throw new Error('Invalid markup from DLS component: ' + name);
  adapter.verifyMarkup(markup, { component: name });
  return markup;
}
