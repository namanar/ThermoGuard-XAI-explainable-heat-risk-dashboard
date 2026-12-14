class RO { observe(){} unobserve(){} disconnect(){} }
(globalThis as any).ResizeObserver = RO;
(window as any).ResizeObserver = RO;
(window as any).matchMedia = (q:string)=>({ matches:false, media:q, onchange:null, addListener(){}, removeListener(){}, addEventListener(){}, removeEventListener(){}, dispatchEvent(){return false;} });
(globalThis as any).matchMedia = (window as any).matchMedia;
