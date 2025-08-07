import { Client, GatewayIntentBits } from 'discord.js';
import Parser from 'rss-parser';
import dotenv from 'dotenv';
import express from 'express';

dotenv.config();

const client = new Client({ intents: [GatewayIntentBits.Guilds] });
const parser = new Parser();

const RSS_URL = process.env.RSS_FEED_URL;
const CHANNEL_ID = process.env.DISCORD_CHANNEL_ID;

let postedLinks = new Set();

// --- Express keep-alive server ---
const app = express();
const PORT = process.env.PORT || 3000;
app.get('/', (req, res) => res.send('Bot is alive!'));
app.listen(PORT, () => console.log(`🌐 Uptime server running on port ${PORT}`));

// --- Discord bot logic ---
client.once('ready', async () => {
  console.log(`✅ Logged in as ${client.user.tag}`);

  try {
    const feed = await parser.parseURL(RSS_URL);
    const itemsToCache = feed.items.slice(1); // skip the most recent
    for (const item of itemsToCache) {
      postedLinks.add(item.link);
    }
    console.log(`🔒 Primed cache with ${postedLinks.size} items. 1 tweet left to post.`);
  } catch (err) {
    console.error('Error during cache priming:', err);
  }

  setInterval(async () => {
    try {
      const feed = await parser.parseURL(RSS_URL);
      const channel = await client.channels.fetch(CHANNEL_ID);

      for (const item of feed.items.reverse()) {
        if (!postedLinks.has(item.link)) {
          postedLinks.add(item.link);
          await channel.send(item.link);
        }
      }

      if (postedLinks.size > 100) {
        postedLinks = new Set(Array.from(postedLinks).slice(-100));
      }
    } catch (err) {
      console.error('Error fetching RSS feed:', err);
    }
  }, 60 * 1000);
});

client.login(process.env.DISCORD_TOKEN);
