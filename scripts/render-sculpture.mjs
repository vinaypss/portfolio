// Rebuild the hero poster from the same mesh and studio shader as the live canvas.
// Set CHROME_PATH to a Chromium executable on systems without Edge.
import { createServer } from 'node:http'
import { readFile, mkdir, writeFile, mkdtemp } from 'node:fs/promises'
import { spawn } from 'node:child_process'
import { tmpdir } from 'node:os'
import { resolve, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
let finish
const saved = new Promise((resolve) => { finish = resolve })
const server = createServer(async (req, res) => {
  try {
    if (req.method === 'POST' && req.url === '/poster') {
      const body = []
      for await (const chunk of req) body.push(chunk)
      await mkdir(join(root, 'public/art'), { recursive: true })
      await writeFile(join(root, 'public/art/titanium-knot.webp'), Buffer.concat(body))
      res.end('OK')
      finish()
      return
    }
    if (req.url === '/') {
      res.setHeader('Content-Type','text/html')
      res.end(`<script type="importmap">{"imports":{"three":"/three.module.js"}}</script>
        <script type="module">
        import * as THREE from 'three';
        import {createSculptureGeometry,createSculptureMaterial,restRotation} from '/mesh.js';
        const renderer = new THREE.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
        renderer.setClearColor(0,0);
        renderer.setSize(1280,1280);
        const camera = new THREE.OrthographicCamera(-2.32,2.32,2.32,-2.32,.1,30);
        camera.position.z=8;
        const mesh = new THREE.Mesh(createSculptureGeometry(), createSculptureMaterial());
        mesh.rotation.set(...restRotation);
        const scene = new THREE.Scene(); scene.add(mesh);
        renderer.render(scene,camera);
        const pic=await new Promise(resolve=>renderer.domElement.toBlob(resolve,'image/webp',.95));
        await fetch('/poster',{method:'POST',body:pic});
        </script>`)
      return
    }
    const files = {
      '/mesh.js': 'src/components/sculptureModel.js',
      '/three.module.js': 'node_modules/three/build/three.module.js',
      '/three.core.js': 'node_modules/three/build/three.core.js',
    }
    if (!files[req.url]) { res.writeHead(404).end(); return }
    res.setHeader('Content-Type','text/javascript')
    res.end(await readFile(resolve(root,files[req.url])))
  } catch (error) { res.writeHead(500).end(String(error)) }
})
await new Promise(resolve => server.listen(0,'127.0.0.1',resolve))
const browserPath = process.env.CHROME_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const profile = await mkdtemp(join(tmpdir(), 'psv-sculpture-'))
const browser = spawn(browserPath, ['--headless=new','--disable-extensions','--no-first-run','--disable-background-networking','--enable-unsafe-swiftshader','--use-angle=swiftshader','--user-data-dir='+profile,'http://127.0.0.1:'+server.address().port], {windowsHide: true, stdio: 'ignore'})
const timeout = setTimeout(() => { console.error('Poster render timed out'); process.exitCode=1; finish() }, 90000)
try { await saved } finally { clearTimeout(timeout); browser.kill(); server.closeAllConnections(); server.close() }
