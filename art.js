const paths={
 install:'<rect x="5" y="2" width="14" height="20" rx="3"/><path d="M11 18h2M12 6v8m-3-3 3 3 3-3"/>',
 moon:'<path d="M20.9 13.5A9.1 9.1 0 0 1 10.5 3.1a9.1 9.1 0 1 0 10.4 10.4Z" fill="#dce9e1"/>',
 photo:'<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="1.6"/><path d="m21 15-5-5-11 11"/>',
 settings:'<circle cx="12" cy="12" r="3.3"/><path d="M9.3 4.2 10 2h4l.7 2.2 2 .95 2.35-.55 2 3.45-1.65 1.7v4.5l1.65 1.7-2 3.45-2.35-.55-2 .95L14 22h-4l-.7-2.2-2-.95-2.35.55-2-3.45 1.65-1.7v-4.5l-1.65-1.7 2-3.45 2.35.55z"/>',
 play:'<path d="M6 4.5q0-2 2-1l12 7.5q1.5 1 0 2L8 20.5q-2 1-2-1z"/>',
 plus:'<path d="M5 12h14m-7-7v14"/>', minus:'<path d="M5 12h14"/>',x:'<path d="m5 5 14 14M5 19 19 5"/>',
 check:'<path d="m4 12 5 5L20 6"/>',done:'<circle cx="12" cy="12" r="9.5"/><path d="m7.5 12 3 3 6-6"/>',
 edit:'<path d="M4.6 15.2 16.3 3.5q1.5-1.6 3.6.5t.6 3.7L8.8 19.4 3 21zM14 6l4 4"/>',
 prev:'<path d="m15 6-6 6 6 6"/>',next:'<path d="m9 6 6 6-6 6"/>',
 wa:'<path d="M3.7 16.7A10 10 0 1 1 7.5 21L2 22.3z"/><path fill="currentColor" stroke="none" d="M7 6.8q1-.6 1.9-.2l1.4 3q.1.6-1.1 1.8a8 8 0 0 0 3.9 3.4q1.3-1.6 1.7-1.6l3 1.4c.6 2.8-2.1 3.7-4.1 3.1C9 16.3 3.5 10.2 7 6.8"/>',
 phone:'<path d="m4 3 4-.5 2 5-2 2a14 14 0 0 0 6.5 6.5l2-2 5 2-.5 4C14 26 0 10 4 3Z"/>',
 down:'<path d="M12 3v12m-5-5 5 5 5-5M3 16v5h18v-5"/>',
 up:'<path d="M12 15V3m-5 5 5-5 5 5M3 16v5h18v-5"/>',
 trash:'<path d="M3 6h18M5 6l1 15h12l1-15M9 6V3h6v3m-5 4v7m4-7v7"/>',
 copy:'<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M5 16H3V3h13v2"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
 sun:'<circle cx="12" cy="12" r="5" fill="#FFD466"/><path d="M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5m13 13L20 20M4 20l1.5-1.5m13-13L20 4"/>'
}
const ic=(k,n=21)=>`<svg aria-hidden="true" width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${paths[k]}</svg>`;
const drawings={
 home:`<path fill="#3B7754" stroke="#3B7754" stroke-width="5" d="M9 29 32 8l23 21v24q0 4-4 4H13q-4 0-4-4z"/><path d="M3 32 32 6l29 26" stroke-width="6" stroke="#3B7754"/><path d="M32 48C8 32 28 24 32 33c6-10 23 0 0 15" fill="#fff5d8" stroke="none"/><path d="M45 12V6h7v13" fill="#3B7754" stroke="#3B7754"/>`,
 milk:`<ellipse cx="32" cy="59" rx="21" ry="3" fill="#e0d9bf" stroke="none"/><g transform="rotate(6 31 32)"><path d="M24 11v8c-1 7-8 9-8 17v19q0 5 16 5t16-5V36c0-8-7-10-8-17v-8" fill="#fffef7"/><path d="M36 14v6c0 6 7 11 7 17v19l-5 2h6l3-3V35l-8-16v-5" stroke="none" fill="#d5e6e8"/><path d="M23 18q9 2 18 0M16 34q16 3 32 0v16q-16 3-32 0Z" fill="#97cbee"/><path d="M32 38c-2 3-5 5-5 8 0 6 10 6 10 0 0-3-4-6-5-8" stroke="none" fill="white"/><rect x="21" y="5" width="22" height="8" rx="3" fill="#579ad3"/><path d="M26 7v3m5-3v3m5-3v3M21 31l5-7" stroke="white"/></g>`,
 news:`<g transform="rotate(-10 32 32)"><path d="M6 20h47v35H11q-5 0-5-5z" fill="#bdc7c2"/><path d="M11 55q4 0 4-6V9h43v41q0 5-5 5z" fill="#fffdf5"/><path d="M21 16h30m-30 5h30" stroke-width="3.4"/><path d="M21 27h13v12H21z" fill="#e9b76a"/><path d="M40 28h11m-11 5h11m-11 5h11M21 44h30m-30 5h30"/></g>`,
 water:`<path d="M25 12v4C14 20 12 23 12 30v24q0 6 20 6t20-6V30c0-7-2-10-13-14v-4" fill="#92d3f2"/><rect x="23" y="5" width="18" height="8" rx="2" fill="#398ac2"/><path d="M46 23v34l5-3V29z" fill="#57b1dd" stroke="none"/><path d="M13 31q18 3 38 0m-38 5q18 3 38 0M13 47q18 3 38 0m-38 5q18 3 38 0"/><path d="M19 27q1-4 7-6m-7 20v2" stroke="white" stroke-width="4"/>`,
 maid:`<g transform="rotate(33 32 32)"><path d="M29 1h6v35h-6z" fill="#d59964"/><path d="M27 29q-10 3-15 24 18 7 40 0-6-21-15-24z" fill="#ffd479"/><path d="m21 54 4-12m4 13 1-11m12 10-4-11m-3 12-1-10" stroke="#b17636"/><path d="M24 28h16l4 8q-11 4-24 0z" fill="#da7b50"/></g><path d="M10 15v10m-5-5h10m2-12v5m-2.5-2.5h5" stroke="#dc9b33"/>`,
 wifi:`<path d="M9 40 6 16m49 24 3-24" stroke-width="4"/><rect x="5" y="37" width="54" height="19" rx="5" fill="#fbfcf5"/><path fill="#a5c2c0" d="M5 45h54v6q0 6-5 6H10q-5 0-5-6Z"/><path d="M14 51h1m6 0h1m6 0h1" stroke-width="3"/><path d="M16 15q16-15 32 0m-26 7q10-10 20 0m-15 6q5-5 10 0" stroke="#417da2" stroke-width="4.5"/><circle cx="32" cy="32" r="1.4" fill="#417da2" stroke="none"/>`,
 other:'<rect x="10" y="10" width="44" height="48" rx="6" fill="#fff8e9"/><path d="M10 24h44M21 5v10M43 5v10m-20 24 7 6 11-12" stroke="#458563" stroke-width="5"/>'
};
function art(key,size=38){
 return `<svg aria-hidden="true" viewBox="0 0 64 64" width="${size}" height="${size}" stroke="#354339" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" fill="none">${drawings[key]||drawings.other}</svg>`
}
const book=`<svg aria-hidden="true" class="book" viewBox="0 0 160 125" fill="none" stroke="#534a34" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
<ellipse cx="84" cy="110" rx="60" ry="6" stroke="none" fill="#e9e2ca"/>
<g stroke="#496a41" fill="#87a776"><path d="M114 98q25-16 21-44m0 12q-17-17 2-32 8 16-2 32m-5 15q3-19 24-18-5 19-24 18m-12 12q-8-3-10-20 18 3 10 20m-4 6q19-16 31 0-20 9-31 0Z"/></g>
<g transform="rotate(-10 72 65)"><rect x="33" y="24" width="78" height="85" rx="6" fill="#dda34c"/><rect x="30" y="20" width="77" height="85" rx="6" fill="#ffdc82"/><rect x="34" y="20" width="70" height="79" rx="4" fill="#fffef8"/>
<path d="M47 15v12m14-12v12m14-12v12m14-12v12" stroke-width="5"/><path stroke="#bdad89" d="M47 42h44M47 54h44M47 66h44M47 78h44M47 90h31"/><path d="M54 33v63" stroke="#eda891" stroke-width="1.2"/>
<path stroke="#5a805a" stroke-width="3" d="m62 46 4 4 7-8m-11 16 4 4 7-8m-11 16 4 4 7-8"/></g>
<g transform="rotate(31 104 64)"><rect x="97" y="14" width="14" height="80" rx="4" fill="#ffc04e"/><path d="M97 90h14l-7 17-7-17" fill="#ffe4ab"/><path d="M97 23h14v6H97z" fill="#a8b9b2"/><path d="M97 23v-4q0-6 7-6t7 6v4Z" fill="#f69a79"/><path d="M104 32v54" stroke="#e29125"/><path d="m102 102 2 5 2-5z" fill="#534a34"/></g>
<path d="M14 45 4 40m15-4L9 23m20 3-3-12m107 5 4-11m3 19 11-6" stroke="#eda937" stroke-width="3.5"/></svg>`;
