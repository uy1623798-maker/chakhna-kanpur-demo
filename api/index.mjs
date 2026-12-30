export default async function handler(req,res) {
  if (!process.env.DATABASE_URL || !process.env.SUPABASE_PUBLISHABLE_KEY) {
    res.setHeader('Cache-Control','no-store')
    return res.status(503).json({message:'Customer accounts will be available soon.'})
  }
  const {default:app}=await import('../backend/runtime.mjs')
  return app(req,res)
}
