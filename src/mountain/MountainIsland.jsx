import {useEffect} from 'react'

// Astro hydrates this controller on load. The scene module is requested only
// when the work reel mounts its canvas host near the viewport.
export default function MountainIsland(){
  useEffect(()=>{
    if(customElements.get('mountain-drive'))return
    customElements.define('mountain-drive',class extends HTMLElement{
      async connectedCallback(){
        const token=this.mountToken=Symbol()
        try{
          const {createDrive}=await import('./drive')
          if(!this.isConnected||token!==this.mountToken)return
          this.dispose=createDrive(this,()=>{this.dataset.ready='true'},()=>this.fail())
        }catch(error){console.warn('Mountain drive unavailable',error);this.fail()}
      }
      fail(){if(this.isConnected)this.dispatchEvent(new CustomEvent('drive-unavailable',{bubbles:true}))}
      disconnectedCallback(){this.mountToken=null;this.dispose?.();this.dispose=null}
    })
  },[])
  return null
}
