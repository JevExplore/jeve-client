// cytoscape-fcose는 타입을 함께 주지 않아 확장 함수 모양만 알려 줌
declare module 'cytoscape-fcose' {
  import type { Ext } from 'cytoscape'

  const fcose: Ext
  export default fcose
}
