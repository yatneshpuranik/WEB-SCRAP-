import puppeteer from "puppeteer";
import fs from "fs";
import csv from "csv-parser";
import { Parser } from "json2csv";

async function scrapeProduct(url, page) {
  try {
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 });

    await new Promise(r => setTimeout(r, 2000 + Math.random() * 2000));

    if (url.includes("amazon")) {
      await page.waitForSelector("#productTitle", { timeout: 15000 });
      return await page.evaluate(() => {
        const title = document.querySelector("#productTitle")?.innerText.trim();
        const price =
          document.querySelector(".a-price .a-offscreen")?.innerText.trim() ||
          document.querySelector(".a-price-whole")?.innerText.trim() ||
          "";
        return { title, price };
      });
    } else if (url.includes("flipkart")) {
      await page.waitForSelector(".B_NuCI", { timeout: 15000 });
      return await page.evaluate(() => {
        const title = document.querySelector(".B_NuCI")?.innerText.trim();
        const price =
          document.querySelector("._30jeq3")?.innerText.trim() || "";
        return { title, price };
      });
    } else {
      return { title: "Not supported", price: "" };
    }
  } catch (err) {
    console.error(`Error scraping ${url}:`, err.message);
    return { title: "Error", price: "" };
  }
}

async function run() {
  const urls = [];
  fs.createReadStream("urls.csv")
    .pipe(csv())
    .on("data", row => urls.push(row.url))
    .on("end", async () => {
      console.log(`Loaded ${urls.length} URLs`);

      const browser = await puppeteer.launch({
        headless: false, // headful to debug
        defaultViewport: null,
        args: ["--start-maximized"]
      });
      const page = await browser.newPage();

      await page.setUserAgent(
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
      );

      const results = [];
      for (const url of urls) {
        console.log(`Scraping: ${url}`);
        const data = await scrapeProduct(url, page);

        const date = new Date().toISOString().split("T")[0];

        results.push({
          title: data.title,
          price: data.price,
          date: date
        });
      }

      await browser.close();

      const parser = new Parser({ fields: ["title", "price", "date"] });
      fs.writeFileSync("output.csv", parser.parse(results));
      console.log("Scraping complete. Results saved to output.csv");
    });
}

run();
