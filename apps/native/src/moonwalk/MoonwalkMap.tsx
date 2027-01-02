import { useEffect, useMemo, useRef, useState } from "react";
import { View } from "react-native";
import {
  WebView as WebViewOf,
  type WebViewMessageEvent,
} from "react-native-webview";
import { useTheme } from "../ui/theme";

// The map on a session being collected, as the web's MoonwalkMap (moonwalk spec, rule 2): where you are and today's
// glimmers around you, on OpenFreeMap's quiet Positron tiles (free, no account or key), drawn by the same map library
// as the web's, inside a web view. It follows you, pausing for 20 seconds after it's moved by hand; one finger scrolls
// the page and two move the map. The glimmers are also said in words beside it, so the map is hidden from screen
// readers.

// The library's class defaults its extra props to undefined, which makes every prop impossible under this TypeScript.
const WebView = WebViewOf<object>;

export type MapGlimmer = {
  key: string;
  lat: number;
  lon: number;
  color: "slate" | "teal" | "periwinkle" | "gold";
  target?: boolean;
};

// Pinned to the web app's version of the map library.
const LIB = "https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl";
const STYLE = "https://tiles.openfreemap.org/styles/positron";

type Look = {
  accent: string;
  surface: string;
  fills: Record<string, string>;
  deeps: Record<string, string>;
};

const page = (lat: number, lon: number, look: Look) => `<!DOCTYPE html>
<html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<link rel="stylesheet" href="${LIB}.css">
<style>html,body,#m{margin:0;height:100%;background:transparent}</style>
</head><body><div id="m"></div>
<script src="${LIB}.js"></script>
<script>
var L=${JSON.stringify(look)},map,you,marks={},lookedAt=0;
function glim(g){var d=document.createElement('div'),deep=L.deeps[g.color],halo=L.fills[g.color];
d.style.cssText='width:26px;height:26px;display:grid;place-items:center;border-radius:999px;background:color-mix(in srgb, '+halo+' 25%, transparent)'+(g.target?';box-shadow:0 0 0 3px '+deep:'');
d.innerHTML='<svg width="18" height="18" viewBox="0 0 24 24"><path d="M12 2l2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2z" fill="'+deep+'"/></svg>';return d;}
function youEl(){var d=document.createElement('div');d.style.cssText='width:18px;height:18px;border-radius:999px;background:'+L.accent+';border:3px solid '+L.surface+';box-shadow:0 0 0 10px color-mix(in srgb, '+L.accent+' 18%, transparent)';return d;}
function fail(){window.ReactNativeWebView.postMessage('failed');}
try{
map=new maplibregl.Map({container:'m',style:'${STYLE}',center:[${lon},${lat}],zoom:16,attributionControl:{compact:true},cooperativeGestures:true,dragRotate:false,pitchWithRotate:false});
map.on('error',function(){});
map.on('movestart',function(e){if(e.originalEvent)lookedAt=Date.now();});
you=new maplibregl.Marker({element:youEl()}).setLngLat([${lon},${lat}]).addTo(map);
}catch(e){fail();}
window.moonwalk=function(s){if(!map)return;you.setLngLat([s.lon,s.lat]);
if(Date.now()-lookedAt>20000)map.easeTo({center:[s.lon,s.lat],duration:600});
var keep={};s.glimmers.forEach(function(g){keep[g.key+(g.target?'*':'')]=g;});
Object.keys(marks).forEach(function(k){if(!keep[k]){marks[k].remove();delete marks[k];}});
Object.keys(keep).forEach(function(k){if(!marks[k]){var g=keep[k];marks[k]=new maplibregl.Marker({element:glim(g)}).setLngLat([g.lon,g.lat]).addTo(map);}});};
if(!window.maplibregl)fail();
</script></body></html>`;

export function MoonwalkMap({
  lat,
  lon,
  glimmers,
}: {
  lat: number;
  lon: number;
  glimmers: MapGlimmer[];
}) {
  const t = useTheme();
  const web = useRef<WebViewOf<object>>(null);
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  // The page is made once, where the session is; what moves after that is sent to it.
  const start = useRef({ lat, lon });
  const html = useMemo(() => {
    const c = t.colors;
    return page(start.current.lat, start.current.lon, {
      accent: c.accent,
      surface: c.surface,
      fills: {
        slate: c.slate,
        teal: c.teal,
        periwinkle: c.periwinkle,
        gold: c.gold,
      },
      deeps: {
        slate: c.slate,
        teal: c.tealDeep,
        periwinkle: c.periwinkleDeep,
        gold: c.goldDeep,
      },
    });
  }, [t.colors]);

  // Sent only when something changed, not on every tick of the page's clock.
  const state = JSON.stringify({ lat, lon, glimmers });
  useEffect(() => {
    if (loaded)
      web.current?.injectJavaScript(
        "window.moonwalk&&window.moonwalk(" + state + ");true;",
      );
  }, [loaded, state]);

  if (failed) return null;
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        height: 240,
        borderRadius: t.radius.md,
        overflow: "hidden",
        marginTop: t.space[3],
        backgroundColor: t.colors.mist,
      }}
    >
      <WebView
        ref={web}
        originWhitelist={["*"]}
        source={{ html }}
        style={{ backgroundColor: "transparent" }}
        nestedScrollEnabled
        onLoadEnd={() => setLoaded(true)}
        onError={() => setFailed(true)}
        onMessage={(e: WebViewMessageEvent) =>
          e.nativeEvent.data === "failed" && setFailed(true)
        }
      />
    </View>
  );
}
