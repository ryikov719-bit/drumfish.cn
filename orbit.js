const vertexSource = `
attribute vec2 aPosition;
attribute vec2 aUV;
varying vec2 vUV;
void main() {
  vUV = aUV;
  gl_Position = vec4(aPosition, 0., 1.);
}
`;

const fragmentSource = `
precision mediump float;
varying vec2 vUV;
uniform sampler2D uPhoto;
uniform float uGlow;
uniform float uFade;
uniform float uGlitch;
uniform float uTime;
void main() {
  vec2 edge = abs(vUV-.5)-vec2(.466,.457);
  float alpha = (1.-smoothstep(.029,.038,length(max(edge,0.)))) * uFade;
  if (alpha < .01) discard;
  vec2 uv = vUV;
  if (uGlitch > .01) {
    float band = floor(uv.y*20.);
    float random = fract(sin(band*71.4+floor(uTime*23.)*8.37)*43758.5453);
    uv.x += step(.75,random)*(random-.75)*uGlitch*.36;
    if (uGlitch > .62) uv = (floor(uv*vec2(53.,42.))+.5)/vec2(53.,42.);
  }
  float shift = uGlitch*.011;
  vec3 color=vec3(texture2D(uPhoto,uv+vec2(shift,0.)).r,texture2D(uPhoto,uv).g,texture2D(uPhoto,uv-vec2(shift,0.)).b);
  gl_FragColor = vec4(color * uGlow, alpha);
}
`;

function makeProgram(gl) {
  const compile = (type, source) => {
    const shader = gl.createShader(type);
    gl.shaderSource(shader,source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw new Error('Unable to compile gallery shader');
    return shader;
  };
  const program = gl.createProgram();
  gl.attachShader(program,compile(gl.VERTEX_SHADER,vertexSource));
  gl.attachShader(program,compile(gl.FRAGMENT_SHADER,fragmentSource));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error('Unable to link gallery shader');
  gl.useProgram(program);
  return program;
}

async function textureFor(gl, href) {
  const photo = new Image();
  photo.src = href;
  await photo.decode();
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,photo);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  return texture;
}

export async function createOrbit(container, photos, openPhoto, reduced) {
  const canvas = container.querySelector('canvas');
  const list = container.querySelector('.orbit-list');
  const caption = container.querySelector('.orbit-caption');
  const toggle = document.querySelector('.orbit-mode');
  const hint = document.querySelector('.orbit-hint');
  const gl = canvas.getContext('webgl',{antialias:true,alpha:false,preserveDrawingBuffer:false});
  if (!gl) return false;
  const program = makeProgram(gl);
  const textures = await Promise.all(photos.map(photo => textureFor(gl,photo.href)));

  const position = gl.getAttribLocation(program,'aPosition');
  const uv = gl.getAttribLocation(program,'aUV');
  const glow = gl.getUniformLocation(program,'uGlow');
  const fade = gl.getUniformLocation(program,'uFade');
  const glitch = gl.getUniformLocation(program,'uGlitch');
  const clock = gl.getUniformLocation(program,'uTime');
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.enableVertexAttribArray(position);
  gl.enableVertexAttribArray(uv);
  gl.vertexAttribPointer(position,2,gl.FLOAT,false,16,0);
  gl.vertexAttribPointer(uv,2,gl.FLOAT,false,16,8);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(.036,.070,.084,1);

  const rowCount = 3;
  const columns = 13;
  const gap = Math.PI*2/columns;
  const meshX = 7;
  const meshY = 5;
  const vertices = new Float32Array(meshX*meshY*6*4);
  const tilt = -.11;
  const cosTilt = Math.cos(tilt);
  const sinTilt = Math.sin(tilt);
  const glyphs = '·+✳※△▧▒#/';
  let width = 0;
  let height = 0;
  let scale = 1;
  let widthAspect = 1;
  let spin = .12;
  let shift = 0;
  let velocityX = 0;
  let velocityY = 0;
  let mode = false;
  let visible = true;
  let frame = 0;
  let previous = 0;
  let hovered = null;
  let changed = 0;
  let selected = -1;
  let targetText = '';
  let captionChanged = 0;
  let drag = null;
  let boxes = [];

  function project(lon,lat) {
    const z = Math.cos(lat)*Math.cos(lon);
    const x = Math.cos(lat)*Math.sin(lon);
    const y = Math.sin(lat);
    const perspective = scale / (1.95-z);
    return [(x*cosTilt-y*sinTilt)*perspective+width*.5, height*.50-(x*sinTilt+y*cosTilt)*perspective];
  }

  function size() {
    if (!mode) return;
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    scale = Math.max(width*.61,height*.92);
    widthAspect = width < 560 ? .98 : 1.08;
    const dpr = Math.min(devicePixelRatio,1.6);
    canvas.width = Math.max(1,Math.round(width*dpr));
    canvas.height = Math.max(1,Math.round(height*dpr));
    gl.viewport(0,0,canvas.width,canvas.height);
    schedule();
  }

  function renderCard(tile,rise) {
    const {lon,lat,photo,z,id} = tile;
    const growth = 1 + rise*.10;
    const w = gap * .435 * widthAspect * growth;
    const h = .143 * growth;
    let offset = 0;
    const points = [];
    for (let row=0;row<=meshY;row++) {
      const v = row/meshY;
      for (let col=0;col<=meshX;col++) {
        const u = col/meshX;
        points.push(project(lon+(u*2-1)*w,lat+(1-v*2)*h));
      }
    }
    function put(row,col) {
      const point = points[row*(meshX+1)+col];
      vertices[offset++] = point[0]/width*2-1;
      vertices[offset++] = 1-point[1]/height*2;
      vertices[offset++] = col/meshX;
      vertices[offset++] = row/meshY;
    }
    for (let row=0;row<meshY;row++) {
      for (let col=0;col<meshX;col++) {
        put(row,col);put(row+1,col);put(row,col+1);
        put(row,col+1);put(row+1,col);put(row+1,col+1);
      }
    }
    gl.bindTexture(gl.TEXTURE_2D,textures[photo]);
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STREAM_DRAW);
    gl.uniform1f(glow, hovered ? .63 + rise*.48 : .95);
    gl.uniform1f(fade,Math.min(1,(z+.1)*2.35));
    gl.uniform1f(glitch,rise?Math.max(0,1-(previous-changed)/410):0);
    gl.drawArrays(gl.TRIANGLES,0,offset/4);
    if (z > .37) {
      boxes.push({
        id,photo,z,
        polygon:[points[0],points[meshX],points[points.length-1],points[points.length-meshX-1]]
      });
    }
  }

  function readCaption(time, photo) {
    if (photo !== selected) {
      selected = photo;
      targetText = photos[photo]?.dataset.caption ?? '';
      captionChanged = time;
    }
    const count = reduced.matches ? targetText.length : Math.floor(targetText.length * Math.min(1,(time-captionChanged)/315));
    const text = [...targetText].map((letter,i) => i<count ? letter : glyphs[(i*7+Math.floor(time/31))%glyphs.length]).join('');
    if (caption.textContent !== text) caption.textContent = text;
  }

  function tick(time) {
    frame = 0;
    if (!visible || !mode || document.hidden) return;
    const dt = Math.min(42,time-previous || 16);
    previous = time;
    if (!drag) {
      spin += velocityX*dt + (hovered ? 0 : .00018)*dt;
      shift += velocityY*dt;
      velocityX *= Math.exp(-dt*.005);
      velocityY *= Math.exp(-dt*.006);
      shift *= Math.exp(-dt*.00065);
    }
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(clock,time/1000);
    const tiles = [];
    for (let r=0;r<rowCount;r++) {
      const rowMotion = r%2 ? -1 : 1;
      const lat = (1-r)*.36 + shift;
      for (let j=0;j<columns;j++) {
        const angle = j*gap + spin*(.88+r*.12) + r*.152 + Math.sin(time*.00013 + r) * .13 * rowMotion;
        const lon = Math.atan2(Math.sin(angle),Math.cos(angle));
        const z = Math.cos(lat)*Math.cos(lon);
        if (z < .03) continue;
        tiles.push({lon,lat,z,id:r*columns+j,photo:(j*3+r*5)%photos.length});
      }
    }
    boxes = [];
    tiles.sort((a,b) => a.z-b.z);
    tiles.forEach(tile => renderCard(tile,hovered?.id === tile.id ? 1 : 0));
    readCaption(time,hovered?.photo ?? tiles.at(-1)?.photo ?? 0);
    schedule();
  }

  function schedule() {
    if (!frame && visible && mode && !document.hidden) frame = requestAnimationFrame(tick);
  }

  function setMode(webgl) {
    mode = webgl;
    container.classList.toggle('is-webgl',webgl);
    canvas.hidden = !webgl;
    list.hidden = webgl;
    hint.hidden = !webgl;
    caption.textContent = '';
    toggle.textContent = webgl ? '查看照片列表' : '打开弧面画廊';
    toggle.setAttribute('aria-pressed',String(webgl));
    if (webgl) size();
    else if (frame) { cancelAnimationFrame(frame); frame=0; }
  }

  function hit(event) {
    const bounds = canvas.getBoundingClientRect();
    const x = event.clientX - bounds.left;
    const y = event.clientY - bounds.top;
    return boxes.findLast(({polygon}) => {
      const cross = polygon.map(([ax,ay],index) => {
        const [bx,by] = polygon[(index+1)%polygon.length];
        return (bx-ax)*(y-ay)-(by-ay)*(x-ax);
      });
      return cross.every(v=>v>=0) || cross.every(v=>v<=0);
    }) ?? null;
  }

  canvas.addEventListener('pointerdown',event => {
    if (!event.isPrimary || event.button !== 0) return;
    drag = {x:event.clientX,y:event.clientY,total:0};
    velocityX = velocityY = 0;
    canvas.classList.add('is-drag');
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove',event => {
    if (!drag) {
      if (event.pointerType !== 'mouse') return;
      const tile = hit(event);
      if (tile?.id !== hovered?.id) changed = performance.now();
      hovered = tile;
      canvas.style.cursor = hovered ? 'pointer' : 'grab';
      return;
    }
    const dx = event.clientX-drag.x;
    const dy = event.clientY-drag.y;
    drag.x = event.clientX;
    drag.y = event.clientY;
    drag.total += Math.hypot(dx,dy);
    spin += dx*.0055;
    shift = Math.max(-.35,Math.min(.35,shift - dy*.00165));
    velocityX = dx*.00017;
    velocityY = -dy*.000055;
    hovered = null;
  });
  canvas.addEventListener('pointerup',event => {
    const tile = drag && drag.total < 7 ? hit(event) : null;
    drag = null;
    canvas.classList.remove('is-drag');
    if (tile) openPhoto(photos[tile.photo]);
  });
  canvas.addEventListener('pointercancel',() => {
    drag = null;
    canvas.classList.remove('is-drag');
  });
  canvas.addEventListener('pointerleave',() => { hovered = null; });
  canvas.addEventListener('wheel',event => {
    if (!event.shiftKey && Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
    event.preventDefault();
    spin += (event.deltaX || event.deltaY)*.003;
  },{passive:false});
  canvas.addEventListener('webglcontextlost',event => {
    event.preventDefault();
    setMode(false);
    toggle.hidden = true;
  });
  toggle.hidden = false;
  toggle.addEventListener('click',() => setMode(!mode && !reduced.matches));
  reduced.addEventListener('change',() => {
    if (reduced.matches) setMode(false);
    toggle.hidden = reduced.matches;
  });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      visible = entries[0].isIntersecting;
      if (visible) schedule();
    }).observe(container);
  }
  if ('ResizeObserver' in window) new ResizeObserver(size).observe(container);
  else window.addEventListener('resize',size);
  document.addEventListener('visibilitychange',schedule);
  setMode(!reduced.matches);
  return {setMode};
}
