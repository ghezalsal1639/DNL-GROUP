import express from "express";
import path from "path";
import cors from "cors";
import { createServer as createViteServer } from "vite";
import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";
import { fileURLToPath } from "url";

dotenv.config();

const app = express();
const PORT = 3000;

// Derive __dirname for ESM or use process.cwd
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

app.use(cors());
app.use(express.json());

// Request logger
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.url}`);
  next();
});

// Initialize Supabase with Service Role Key for full access
const supabaseUrl = process.env.VITE_SUPABASE_URL || "";
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";

let supabase: any = null;
if (supabaseUrl && supabaseServiceRoleKey) {
  try {
    supabase = createClient(supabaseUrl, supabaseServiceRoleKey);
  } catch (err) {
    console.error("Failed to initialize Supabase client:", err);
  }
}

// API Routes
app.get("/api/sync/fetch-all", async (req, res) => {
  if (!supabase) return res.status(500).json({ success: false, error: "Supabase not configured on server" });
  
  try {
    const { data, error } = await supabase
      .from('dnl_sync_data')
      .select('collection, id, data');

    if (error) throw error;

    const grouped: Record<string, any[]> = {};
    data?.forEach((row: any) => {
      if (row.collection === 'system_config') {
        if (!grouped[row.collection]) grouped[row.collection] = [];
        grouped[row.collection].push({ id: row.id, data: row.data });
      } else {
        if (!grouped[row.collection]) grouped[row.collection] = [];
        grouped[row.collection].push(row.data);
      }
    });

    res.json({ success: true, data: grouped });
  } catch (err: any) {
    console.error("Error in fetch-all:", err);
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post("/api/sync/upsert", async (req, res) => {
  if (!supabase) return res.status(500).json({ success: false, error: "Supabase not configured on server" });
  
  const { collection, id, data } = req.body;
  if (!collection || !id) return res.status(400).json({ success: false, error: "Missing collection or id" });

  try {
    const { error } = await supabase
      .from('dnl_sync_data')
      .upsert({
        collection,
        id: id.toString(),
        data,
        updated_at: Date.now()
      }, { onConflict: 'collection,id' });

    if (error) throw error;
    res.json({ success: true });
  } catch (err: any) {
    console.error("Error in upsert:", err);
    res.status(500).json({ success: false, error: err.message });
  }
});

app.delete("/api/sync/delete", async (req, res) => {
  if (!supabase) return res.status(500).json({ success: false, error: "Supabase not configured on server" });
  
  const { collection, id } = req.body;
  if (!collection || !id) return res.status(400).json({ success: false, error: "Missing collection or id" });

  try {
    const { error } = await supabase
      .from('dnl_sync_data')
      .delete()
      .eq('collection', collection)
      .eq('id', id);

    if (error) throw error;
    res.json({ success: true });
  } catch (err: any) {
    console.error("Error in delete:", err);
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post("/api/sync/ensure-table", async (req, res) => {
  if (!supabase) return res.status(500).json({ success: false, error: "Supabase not configured on server" });
  
  try {
    const { error } = await supabase.from('dnl_sync_data').select('collection').limit(1);
    
    if (error && (error.code === '42P01' || error.message.includes('does not exist'))) {
       return res.status(400).json({ 
         success: false, 
         error: "Table dnl_sync_data does not exist. Please create it in the Supabase SQL Editor." 
       });
    }

    res.json({ success: true, message: "Table checked/verified" });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// API 404 Catch-all (Returns JSON instead of HTML to prevent Unexpected Token T error)
app.all("/api/*all", (req, res) => {
  res.status(404).json({ success: false, error: `API endpoint ${req.method} ${req.url} not found` });
});

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { 
        middlewareMode: true,
        hmr: false,
        watch: null
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    // In production, server.cjs is in the dist/ folder
    // distPath should be the absolute path to the dist folder
    const distPath = path.resolve(__dirname); 
    console.log(`Serving static files from: ${distPath}`);
    
    app.use(express.static(distPath));
    app.get("*all", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
