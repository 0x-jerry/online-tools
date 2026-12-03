export interface ToolManifest {
  hide?: boolean
  name: string
  route: string
  description?: string

  /**
   * https://icones.js.org/collection/carbon
   */
  icon?: string

  /**
   * auto generate at runtime
   */
  id?: string
}

export const allTools: ToolManifest[] = [
  {
    name: 'Welcome',
    route: '/',
    icon: 'i-carbon:home',
  },
  {
    name: 'Validate JSON Schema',
    route: '/json-schema/validator',
    icon: 'i-carbon:json',
  },
  {
    name: 'Markdown Preview',
    route: '/markdown',
    icon: 'i-carbon:document',
  },
  {
    name: 'Latex Preview',
    route: '/latex',
    icon: 'i-carbon:math-curve',
  },
  {
    name: 'Mermaid Preview',
    route: '/mermaid',
    icon: 'i-carbon:flow',
  },
  {
    name: 'UUID Generator',
    route: '/uuid',
    icon: 'i-carbon:fingerprint-recognition',
  },
  {
    name: 'Num Convert',
    route: '/num-convert',
    icon: 'i-carbon:calculator',
  },
  {
    name: 'ComfyUI Metadata',
    route: '/comfyui-metadata',
    icon: 'i-carbon:image-search',
  },
  {
    name: 'Merge Light/Dark Images',
    route: '/merge-light-dark',
    icon: 'i-carbon:contrast',
  },
]

allTools.forEach((item, idx) => {
  item.id = idx.toString()
})

export const visibleTools = allTools.filter((n) => n.hide !== true)
