import React from 'react'
import type { ReactCodeMirrorRef } from '@uiw/react-codemirror'

export default function CodeKeys({editor,disabled}:{editor:React.RefObject<ReactCodeMirrorRef|null>;disabled:boolean}) {
  function insert(key:string) {
    const view=editor.current?.view
    if (!view || disabled) return
    const {from,to}=view.state.selection.main
    const pair=key.length===2
    const text=pair?key[0]+view.state.sliceDoc(from,to)+key[1]:key
    view.dispatch({
      changes:{from,to,insert:text},
      selection:{anchor:from+text.length-(pair?1:0)},
      scrollIntoView:true,
      userEvent:'input.type'
    })
    view.focus()
  }
  return <div className="codeKeys" aria-label="Phím tắt Python">
    {['    ','()','""','[]',':','=','_'].map(key=>
      <button type="button" key={key} disabled={disabled} onMouseDown={e=>e.preventDefault()}
        onClick={()=>insert(key)}>{key.trim()||'Tab'}</button>)}
  </div>
}
