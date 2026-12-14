const express = require('express');
const { createCanvas, GlobalFonts } = require('@napi-rs/canvas');
const path = require('path');
const fs = require('fs');
const https = require('https');

const app = express();
app.use(express.json());

// রুট ডিরেক্টরিতেই ফন্ট সেভ হবে
const FONT_PATH = path.join(__dirname, 'font.ttf');
const FONT_URL = 'https://raw.githubusercontent.com/google/fonts/main/ofl/hindsiliguri/HindSiliguri-Bold.ttf';

// ১৮+ ও সংবেদনশীল শব্দের ব্ল্যাকলিস্ট (ইংরেজি ও বাংলা)
const BLOCKED_WORDS = [
  'porn', 'xxx', 'sex', 'sexy', 'nude', 'naked', 'erotic', 'nsfw', 'hentai',
  'boobs', 'vagina', 'penis', 'blowjob', 'dildo', 'masturbat', 'milf', 'orgasm',
  'horny', 'hardcore', 'onlyfans', '18+', 'সেক্স', 'পর্ন', 'চটি', 'যৌন', 'নগ্ন',
  'মাগি', 'বেশ্যা', 'সঙ্গম', 'স্তন', 'লিঙ্গ', 'কামুক'
];

// সেফটি ফিল্টার ফাংশন
function isSafeContent(text) {
  if (!text) return true;
  // স্পেস ও স্পেশাল ক্যারেক্টার নরম্যালাইজ করে চেক
  const cleaned = text.toLowerCase().replace(/[\.\-_\s@#$]/g, '');
  const lowerOriginal = text.toLowerCase();

  for (const word of BLOCKED_WORDS) {
    if (lowerOriginal.includes(word) || cleaned.includes(word)) {
      return false; // ১৮+ কনটেন্ট পাওয়া গেছে
    }
  }
  return true;
}

// ফন্ট স্বয়ংক্রিয়ভাবে ডাউনলোড ও রেজিস্টার করার ফাংশন
function ensureFontExists() {
  return new Promise((resolve) => {
    if (fs.existsSync(FONT_PATH)) {
      GlobalFonts.registerFromPath(FONT_PATH, 'MasterFont');
      console.log('✅ ফন্ট লোড হয়েছে!');
      return resolve();
    }

    console.log('⏳ ফন্ট ডাউনলোড হচ্ছে, কিছুক্ষণ অপেক্ষা করুন...');
    const file = fs.createWriteStream(FONT_PATH);

    function fetchFont(url) {
      https.get(url, (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          return fetchFont(res.headers.location);
        }
        res.pipe(file);
        file.on('finish', () => {
          file.close(() => {
            GlobalFonts.registerFromPath(FONT_PATH, 'MasterFont');
            console.log('✅ ফন্ট ডাউনলোড সম্পন্ন হয়েছে!');
            resolve();
          });
        });
      }).on('error', (err) => {
        console.error('ফন্ট ডাউনলোড সমস্যা:', err.message);
        resolve();
      });
    }
    fetchFont(FONT_URL);
  });
}

// রুট থেকে index.html সার্ভ করা
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

// লাইন ব্রেক ফাংশন
function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let currentLine = words[0];

  for (let i = 1; i < words.length; i++) {
    const word = words[i];
    const width = ctx.measureText(currentLine + " " + word).width;
    if (width < maxWidth) {
      currentLine += " " + word;
    } else {
      lines.push(currentLine);
      currentLine = word;
    }
  }
  lines.push(currentLine);
  return lines;
}

// জেনারেট API (সেফটি গার্ড সহ)
app.post('/api/generate', (req, res) => {
  const { prompt, type } = req.body;
  const text = prompt ? prompt.trim() : "VIRAL VIDEO THUMBNAIL";

  // ১৮+ ফিল্টার চেক
  if (!isSafeContent(text)) {
    return res.status(400).json({
      error: "⚠️ Safety Block: ১৮+ বা কোনো প্রকার সংবেদনশীল বিষয় দিয়ে থাম্বনেইল তৈরি নিষিদ্ধ!"
    });
  }

  const isShorts = type === 'short';
  const width = isShorts ? 1080 : 1280;
  const height = isShorts ? 1920 : 720;

  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d');

  // ব্যাকগ্রাউন্ড গ্রেডিয়েন্ট
  const gradient = ctx.createRadialGradient(
    width / 2, height / 2, 40,
    width / 2, height / 2, Math.max(width, height) / 1.2
  );
  gradient.addColorStop(0, '#1e1b4b');
  gradient.addColorStop(0.7, '#0b0c10');
  gradient.addColorStop(1, '#000000');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  // নিয়ন গ্লো
  ctx.save();
  ctx.fillStyle = 'rgba(234, 179, 8, 0.12)';
  ctx.beginPath();
  ctx.arc(width * 0.75, height * 0.25, width * 0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // ফন্ট ও টেক্সট সাইজ
  const baseFontSize = isShorts ? 95 : 85;
  ctx.font = `900 ${baseFontSize}px MasterFont, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const maxWidth = width * 0.85;
  const lines = wrapText(ctx, text, maxWidth);
  const lineHeight = baseFontSize * 1.25;
  const totalHeight = lines.length * lineHeight;
  let startY = (height - totalHeight) / 2 + (lineHeight / 2);

  // টেক্সট রেন্ডার
  lines.forEach((line, index) => {
    const yPos = startY + (index * lineHeight);

    ctx.lineWidth = 18;
    ctx.strokeStyle = '#000000';
    ctx.strokeText(line, width / 2, yPos);

    ctx.shadowColor = 'rgba(0, 0, 0, 0.95)';
    ctx.shadowBlur = 25;
    ctx.shadowOffsetX = 8;
    ctx.shadowOffsetY = 10;

    ctx.fillStyle = (index === lines.length - 1 && lines.length > 1) ? '#FACC15' : '#FFFFFF';
    ctx.fillText(line, width / 2, yPos);
    ctx.shadowColor = 'transparent';
  });

  // চারপাশের নিয়ন ফ্রেম
  ctx.lineWidth = 12;
  ctx.strokeStyle = '#FACC15';
  ctx.strokeRect(18, 18, width - 36, height - 36);

  const buffer = canvas.toBuffer('image/png');
  res.set('Content-Type', 'image/png');
  res.send(buffer);
});

const PORT = process.env.PORT || 3000;
ensureFontExists().then(() => {
  app.listen(PORT, () => console.log(`🚀 সার্ভার চালু হয়েছে পোর্ট ${PORT}`));
});