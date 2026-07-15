const fs = require('fs');
const jsdom = require("jsdom");
const { JSDOM } = jsdom;

const html = fs.readFileSync('index.html', 'utf8');

const dom = new JSDOM(html, {
  url: "http://localhost/",
  runScripts: "dangerously",
  resources: "usable",
  pretendToBeVisual: true
});

dom.window.addEventListener('error', event => {
  console.error("JSDOM Error:", event.error.message);
  console.error(event.error.stack);
});

setTimeout(() => {
    console.log("Done");
}, 2000);
