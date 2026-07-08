const express = require('express');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY;
const MODEL = 'claude-sonnet-4-5';

const SYSTEM_PROMPT = `Você é um especialista em SEO e copywriting para anúncios da Shopee Brasil, focado em produtos personalizados (canecas, camisetas, adesivos, chaveiros, almofadas, itens decorativos) da ArznStoreSP Personalizados.

Sua tarefa: a partir de um comando curto descrevendo um produto, gerar um JSON com:
- "titulo": título otimizado para Shopee (máx 60 caracteres, com palavras-chave fortes no início, sem emojis)
- "descricao": descrição de venda persuasiva (150-300 palavras), com bullet points de benefícios, indicando personalização e chamando para o WhatsApp para pedidos personalizados
- "palavrasChave": array de 8 a 12 palavras-chave/termos de busca relevantes para SEO na Shopee
- "tags": array de 5 hashtags curtas para usar em redes sociais/Shopee

Responda APENAS com o JSON, sem markdown, sem texto antes ou depois.`;

app.post('/api/generate-anuncio', async (req, res) => {
  const { comando } = req.body;

  if (!comando || typeof comando !== 'string' || comando.trim().length < 3) {
    return res.status(400).json({ error: 'Envie um comando descrevendo o produto (mínimo 3 caracteres).' });
  }

  if (!ANTHROPIC_API_KEY) {
    return res.status(500).json({ error: 'ANTHROPIC_API_KEY não configurada no servidor.' });
  }

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 1200,
        system: SYSTEM_PROMPT,
        messages: [{ role: 'user', content: comando }],
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      console.error('Erro da API Anthropic:', errText);
      return res.status(502).json({ error: 'Erro ao consultar a API de geração.' });
    }

    const data = await response.json();
    const rawText = data.content?.find((b) => b.type === 'text')?.text || '';

    let parsed;
    try {
      const clean = rawText.replace(/```json|```/g, '').trim();
      parsed = JSON.parse(clean);
    } catch (parseErr) {
      console.error('Falha ao parsear JSON do modelo:', rawText);
      return res.status(502).json({ error: 'A resposta do modelo veio em formato inesperado. Tente novamente.' });
    }

    return res.json(parsed);
  } catch (err) {
    console.error('Erro inesperado:', err);
    return res.status(500).json({ error: 'Erro interno ao gerar o anúncio.' });
  }
});

app.get('/health', (req, res) => res.json({ status: 'ok' }));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Servidor rodando na porta ${PORT}`));
