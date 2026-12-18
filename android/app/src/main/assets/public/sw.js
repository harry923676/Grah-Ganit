/**
 * Copyright 2018 Google Inc. All Rights Reserved.
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *     http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// If the loader is already loaded, just stop.
if (!self.define) {
  let registry = {};

  // Used for `eval` and `importScripts` where we can't get script URL by other means.
  // In both cases, it's safe to use a global var because those functions are synchronous.
  let nextDefineUri;

  const singleRequire = (uri, parentUri) => {
    uri = new URL(uri + ".js", parentUri).href;
    return registry[uri] || (
      
        new Promise(resolve => {
          if ("document" in self) {
            const script = document.createElement("script");
            script.src = uri;
            script.onload = resolve;
            document.head.appendChild(script);
          } else {
            nextDefineUri = uri;
            importScripts(uri);
            resolve();
          }
        })
      
      .then(() => {
        let promise = registry[uri];
        if (!promise) {
          throw new Error(`Module ${uri} didn’t register its module`);
        }
        return promise;
      })
    );
  };

  self.define = (depsNames, factory) => {
    const uri = nextDefineUri || ("document" in self ? document.currentScript.src : "") || location.href;
    if (registry[uri]) {
      // Module is already loading or loaded.
      return;
    }
    let exports = {};
    const require = depUri => singleRequire(depUri, uri);
    const specialDeps = {
      module: { uri },
      exports,
      require
    };
    registry[uri] = Promise.all(depsNames.map(
      depName => specialDeps[depName] || require(depName)
    )).then(deps => {
      factory(...deps);
      return exports;
    });
  };
}
define(['./workbox-afac4cd2'], (function (workbox) { 'use strict';

  self.skipWaiting();
  workbox.clientsClaim();
  /**
   * The precacheAndRoute() method efficiently caches and responds to
   * requests for URLs in the manifest.
   * See https://goo.gl/S9QRab
   */
  workbox.precacheAndRoute([{
    "url": "registerSW.js",
    "revision": "1872c500de691dce40960bb85481de07"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "eb08f2b1218318a184b61d01287716ba"
  }, {
    "url": "pwa-512x512.png",
    "revision": "571e6541e4429e6c06c4b17b548e24e2"
  }, {
    "url": "pwa-192x192.png",
    "revision": "ac9a4f9efb255767921b26bbc2ab39ee"
  }, {
    "url": "index.html",
    "revision": "9ad14da5f2167b1e0e85e554b0d88fd3"
  }, {
    "url": "icon.svg",
    "revision": "d82afff493f6d27be88f0364fe6b1d8e"
  }, {
    "url": "icon-maskable.svg",
    "revision": "26b07772853e35dbeef02cacbf6be6a6"
  }, {
    "url": "favicon.ico",
    "revision": "74b2cc767b80166f933a6ad109ee181a"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "c3076233105a689f47c65e39836b54d5"
  }, {
    "url": "assets/web-z8G81yPD.js",
    "revision": null
  }, {
    "url": "assets/web-o1LymWP2.js",
    "revision": null
  }, {
    "url": "assets/web-DMukmbmY.js",
    "revision": null
  }, {
    "url": "assets/web-CuRJ-MCI.js",
    "revision": null
  }, {
    "url": "assets/web-CMkGg13j.js",
    "revision": null
  }, {
    "url": "assets/purify.es-BE41VYJF.js",
    "revision": null
  }, {
    "url": "assets/index.es-BNKmbiTf.js",
    "revision": null
  }, {
    "url": "assets/index-EzaGjEsO.js",
    "revision": null
  }, {
    "url": "assets/index-DnFQmoED.css",
    "revision": null
  }, {
    "url": "assets/html2canvas-DJW-QGsw.js",
    "revision": null
  }, {
    "url": "apple-touch-icon.png",
    "revision": "c3076233105a689f47c65e39836b54d5"
  }, {
    "url": "favicon.ico",
    "revision": "74b2cc767b80166f933a6ad109ee181a"
  }, {
    "url": "icon.svg",
    "revision": "d82afff493f6d27be88f0364fe6b1d8e"
  }, {
    "url": "pwa-192x192.png",
    "revision": "ac9a4f9efb255767921b26bbc2ab39ee"
  }, {
    "url": "pwa-512x512.png",
    "revision": "571e6541e4429e6c06c4b17b548e24e2"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "eb08f2b1218318a184b61d01287716ba"
  }, {
    "url": "manifest.webmanifest",
    "revision": "6c5b8a84a15429d965903de15ad0ca77"
  }], {});
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("index.html"), {
    denylist: [/^\/api\//, /^\/__\//]
  }));
  workbox.registerRoute(/^https:\/\/fonts\.googleapis\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "google-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');
  workbox.registerRoute(/^https:\/\/fonts\.gstatic\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "gstatic-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');

}));
