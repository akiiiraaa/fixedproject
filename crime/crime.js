const puppeteer = require("puppeteer");

/* SELECT LOCATION */
const LOCATION = "south-dakota"; 
// options: "south-dakota" or "arbour-hill"

/* LOCATION -> CRIME PAGE */
const crimePages = {
    "south-dakota": "https://www.prisonblock.com/crimes/steal-weapon",
    "arbour-hill": "https://www.prisonblock.com/crimes/search-roof"
};

const crimePage = crimePages[LOCATION];

let initialTime = new Date();
let initialTimeInventory = new Date();

function delay(ms){
    return new Promise(r=>setTimeout(r,ms));
}

async function safeGoto(page,url){
    try{
        await page.goto(url,{waitUntil:"domcontentloaded",timeout:60000});
    }catch{
        await delay(100);
    }
}

async function solveCaptcha(page){
    try{
        const captcha = await page.$(".g-recaptcha");
        if(captcha){
            await captcha.click();
        }
    }catch{}
}

async function getStat(page,selector){
    try{
        const text = await page.$eval(selector,el=>el.textContent.trim());
        return parseInt(text.replace(/[%\,]/g,''),10);
    }catch{
        return null;
    }
}

async function useItem(page,statSelector,slotSelector,threshold){

    try{

        let value = await getStat(page,statSelector);
        if(value === null || value >= threshold) return;

        let tries = 0;

        while(value < threshold && tries < 10){

            try{

                const slot = await page.$(slotSelector);

                if(slot){
                    await slot.click();
                }

                await delay(30);

                const newValue = await getStat(page,statSelector);

                if(newValue !== null){
                    value = newValue;
                }

            }catch{
                await delay(30);
            }

            tries++;
        }

    }catch{}
}

function crime(){

(async()=>{

const browser = await puppeteer.launch({
headless:false,
defaultViewport:null,
executablePath:"C:/Program Files/Google/Chrome/Application/chrome.exe",
userDataDir:"./chrome-profile",
args:[
"--start-maximized",
"--disable-blink-features=AutomationControlled"
]
});

const page = await browser.newPage();
page.setDefaultTimeout(0);

const client = await page.target().createCDPSession();

/* START INVENTORY */

await safeGoto(page,"https://www.prisonblock.com/inventory");

try{
await page.waitForSelector("#drug2 .fa-plus-circle",{visible:true});
await page.click("#drug2 .fa-plus-circle");
}catch{}

await safeGoto(page,crimePage);

initialTimeInventory = new Date();

while(true){

try{

const now = new Date();

/* COOKIE REFRESH */

if((now-initialTime)/(1000*60) >= 0.35){

try{

const cookies = await client.send("Network.getAllCookies");

const keep = ["pbpid","lastuser"];

const filtered = cookies.cookies.filter(c =>
keep.includes(c.name) && c.domain.includes("prisonblock.com")
);

await client.send("Network.clearBrowserCookies");

for(const cookie of filtered){
await client.send("Network.setCookie",cookie);
}

}catch{}

initialTime = new Date();

await safeGoto(page,crimePage);

}

/* INVENTORY REFILL */

if((now-initialTimeInventory)/(1000*60) >= 5.16){

await safeGoto(page,"https://www.prisonblock.com/inventory");

try{
await page.waitForSelector("#drug2 .fa-plus-circle",{visible:true});
await page.click("#drug2 .fa-plus-circle");
}catch{}

initialTimeInventory = new Date();

await safeGoto(page,crimePage);

}

/* ITEM USAGE */

/* Large water bottle ONLY when stamina < 30% */
await useItem(page,"#um_stamina",".quickslot:nth-child(3) input",30);

/* Nerve refill */
await useItem(page,"#um_nerve",".quickslot:nth-child(2) input",100);

/* CAPTCHA */

await solveCaptcha(page);

/* SITE MESSAGE */

try{

const msg = await page.$(".siteMessage");

if(msg){

const text = await page.evaluate(el=>el.textContent,msg);

console.log(text);

if(
text.includes("isolation") ||
text.includes("guard caught") ||
text.includes("too much for you")
){
await safeGoto(page,crimePage);
}

}

}catch{}

/* ENSURE CRIME PAGE */

if(page.url() !== crimePage){
await safeGoto(page,crimePage);
}

/* FAST LOOP */

await delay(40 + Math.random()*20);

}catch{
await delay(60);
}

}

})();

}

module.exports = crime;