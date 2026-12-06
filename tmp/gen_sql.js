const fs = require("fs");
const videos = JSON.parse(fs.readFileSync("/tmp/playlist_39_videos.json", "utf8"));

function determineCategory(title) {
  const t = title.toLowerCase();
  if (
    t.includes("quran") ||
    t.includes("kahf") ||
    t.includes("buruj") ||
    t.includes("suleiman") ||
    t.includes("musa") ||
    t.includes("ibrahim") ||
    t.includes("qarun") ||
    t.includes("garden") ||
    t.includes("gardens") ||
    t.includes("cave") ||
    t.includes("killer of 99")
  ) {
    return "قصص قرآني";
  }
  if (t.includes("tafseer") || t.includes("surah") || t.includes("ayah")) {
    return "تفسير";
  }
  return "سيرة";
}

let sql = `-- =========================================================================\n`;
sql += `-- 1. إنشاء وتجهيز جدول الفيديوهات التعليمية في Supabase\n`;
sql += `-- =========================================================================\n`;
sql += `CREATE TABLE IF NOT EXISTS video_lessons (\n`;
sql += `  id TEXT PRIMARY KEY,\n`;
sql += `  title TEXT NOT NULL,\n`;
sql += `  url TEXT NOT NULL,\n`;
sql += `  category TEXT DEFAULT 'تفسير',\n`;
sql += `  notes TEXT,\n`;
sql += `  shared_student_ids JSONB DEFAULT '[]'::jsonb,\n`;
sql += `  watched_by_student_ids JSONB DEFAULT '[]'::jsonb,\n`;
sql += `  created_at TIMESTAMPTZ DEFAULT NOW(),\n`;
sql += `  updated_at TIMESTAMPTZ DEFAULT NOW()\n`;
sql += `);\n\n`;
sql += `ALTER TABLE video_lessons ADD COLUMN IF NOT EXISTS category TEXT DEFAULT 'تفسير';\n`;
sql += `ALTER TABLE video_lessons ENABLE ROW LEVEL SECURITY;\n\n`;
sql += `DO $$ BEGIN\n  CREATE POLICY "Allow public select on video_lessons" ON video_lessons FOR SELECT USING (true);\nEXCEPTION WHEN duplicate_object THEN NULL; END $$;\n\n`;
sql += `DO $$ BEGIN\n  CREATE POLICY "Allow public insert on video_lessons" ON video_lessons FOR INSERT WITH CHECK (true);\nEXCEPTION WHEN duplicate_object THEN NULL; END $$;\n\n`;
sql += `DO $$ BEGIN\n  CREATE POLICY "Allow public update on video_lessons" ON video_lessons FOR UPDATE USING (true);\nEXCEPTION WHEN duplicate_object THEN NULL; END $$;\n\n`;
sql += `DO $$ BEGIN\n  CREATE POLICY "Allow public delete on video_lessons" ON video_lessons FOR DELETE USING (true);\nEXCEPTION WHEN duplicate_object THEN NULL; END $$;\n\n`;

sql += `-- =========================================================================\n`;
sql += `-- 2. إدراج جميع الفيديوهات الـ 39 من قائمة التشغيل ببياناتها الكاملة\n`;
sql += `-- =========================================================================\n`;
sql += `INSERT INTO video_lessons (id, title, url, category, notes, shared_student_ids, watched_by_student_ids)\nVALUES\n`;

const rows = videos.map((v, i) => {
  const cat = determineCategory(v.title);
  const cleanTitle = v.title.replace(/'/g, "''");
  const id = `yt-${v.id}`;
  const url = v.url;
  const notes = `الحلقة ${i + 1} - من سلسلة قصص إسلامية وقرآنية هادفة`;
  return `  ('${id}', '${cleanTitle}', '${url}', '${cat}', '${notes}', '["student-sulayman", "student-ibrahim", "student-ali"]'::jsonb, '[]'::jsonb)`;
});

sql += rows.join(",\n") + "\n";
sql += `ON CONFLICT (id) DO UPDATE SET\n`;
sql += `  title = EXCLUDED.title,\n`;
sql += `  url = EXCLUDED.url,\n`;
sql += `  category = EXCLUDED.category,\n`;
sql += `  notes = EXCLUDED.notes,\n`;
sql += `  shared_student_ids = EXCLUDED.shared_student_ids,\n`;
sql += `  updated_at = NOW();\n`;

fs.writeFileSync("/tmp/supabase_playlist_import.sql", sql);
console.log("SQL generated successfully! Size:", sql.length);
console.log("Total entries in SQL:", rows.length);
