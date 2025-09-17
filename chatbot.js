function initializeChatbot(config) {
    /* ───────────── CONFIG (loaded from environment) ───────────── */
    const ALGOLIA_APP_ID = config.INDEX2_APP_ID;
    const ALGOLIA_API_KEY = config.INDEX2_API_KEY;
    const INDEX_NAME = config.INDEX2_NAME;
    const OPENAI_API_KEY = config.OPENAI_API_KEY;

    const maxSearchResults = 20;
    const maxHitsDisplay = 5; // Increased to show more results
    const attributesForHitCard = ["bpm", "description", "total_time"];
    const numAttributes = ["bpm", "plays", "tracklistcount", "total_time"];
    const logoImg = "https://www.fitradio.com/assets/images/logo.svg";
    const companyName = "FITRADIO";
    const companyContext =
        "FITRADIO is the source for high energy mixes for your workout.";
    const chatbotName = "Jam";
    const hitImageAttribute = "background_image";
    const hitUrlAttribute = "url";
    const hitTitleAttribute = "title";
    const collapseIcon =
        "https://play-lh.googleusercontent.com/AZZNUp7mYYjFUqhy1o1K4guOnpqjVlj5jlPcU3-KY8TUJTfeCMQzmUS4ZPbLxTKa7Q0";

    /* ─────────────── Context settings ─────────────── */
    const CTX_LOCALSTORAGE_KEY = "enhanced_qp_ctx_v1";
    const CTX_MAX_TURNS = 6;
    const CTX_SUMMARY_BUL_MIN = 3;
    const CTX_SUMMARY_BUL_MAX = 6;

    /* ─────────────── Context Manager ─────────────── */
    class ContextManager {
        constructor({ key = CTX_LOCALSTORAGE_KEY, maxTurns = CTX_MAX_TURNS } = {}) {
            this.key = key;
            this.maxTurns = maxTurns;
            let saved = {};
            try {
                saved = JSON.parse(localStorage.getItem(this.key) || "{}");
            } catch { }
            this.turns = Array.isArray(saved.turns) ? saved.turns : [];
            this.summary = typeof saved.summary === "string" ? saved.summary : "";
        }
        _save() {
            try {
                localStorage.setItem(
                    this.key,
                    JSON.stringify({ turns: this.turns, summary: this.summary })
                );
            } catch { }
        }
        clear() {
            this.turns = [];
            this.summary = "";
            this._save();
        }
        async addTurn(turn) {
            this.turns.push(turn);
            if (this.turns.length > this.maxTurns) {
                const overflow = this.turns.splice(0, 2);
                const chunk = overflow
                    .map((t) => `${t.role.toUpperCase()}: ${t.content}`)
                    .join("\n");
                this.summary = await this._summarizeChunk(chunk, this.summary);
            }
            this._save();
        }
        buildMessages({ systemPrompt, newUserText }) {
            const msgs = [{ role: "system", content: systemPrompt }];
            if (this.summary?.trim()) {
                msgs.push({
                    role: "system",
                    content: `Conversation summary so far:\n${this.summary}`,
                });
            }
            msgs.push(...this.turns);
            msgs.push({ role: "user", content: newUserText });
            return msgs;
        }
        async _summarizeChunk(chunk, priorSummary) {
            const bullets = Math.max(
                CTX_SUMMARY_BUL_MIN,
                Math.min(CTX_SUMMARY_BUL_MAX, 5)
            );
            const messages = [
                {
                    role: "system",
                    content:
                        "You are a concise minutes bot. Compress dialogue into crisp bullets.",
                },
                {
                    role: "user",
                    content: `Prior summary (may be empty): ${priorSummary || "(none)"}

New dialogue to fold in:
${chunk}

Update the running summary in ${bullets} bullet points. Keep names, intents, decisions, and follow-ups.`,
                },
            ];
            const text = await chatOpenAI(messages, 0.2);
            return (text || "").trim();
        }
    }


    /* ───────────── NEW: collapse icon (emoji or image) ───────────── */
    const COLLAPSE_ICON = collapseIcon;

    /* ─────────────────────────── UI helpers ────────────────────────── */
    function injectUI() {
        const div = document.createElement("div");
        div.innerHTML = `
        <style>
          @import url('https://fonts.googleapis.com/css2?family=Soria:wght@400;500;600;700&display=swap');
          .floating-chat{position:fixed;bottom:20px;right:20px;width:60%;height:60%;display:flex;flex-direction:column;z-index:9999;font-family:'Soria',sans-serif;background:#fff;border-radius:16px;box-shadow:0 8px 32px rgba(0,0,0,.15);overflow:hidden;backdrop-filter:blur(10px)}
          .floating-chat .close-btn{position:absolute;top:12px;right:16px;font-size:22px;font-weight:600;color:#666;cursor:pointer;transition:color 0.2s ease;font-family:'Soria',sans-serif}
          .floating-chat .close-btn:hover{color:#333}
          .floating-chat .reset-btn{position:absolute;top:12px;right:50px;font-size:20px;font-weight:600;color:#666;cursor:pointer;transition:color 0.2s ease;font-family:'Soria',sans-serif}
          .floating-chat .reset-btn:hover{color:#333}
          #chat{flex:1;overflow-y:auto;padding:1.5em;background:#fff;font-family:'Soria',sans-serif}
          .message{margin-bottom:1.2em;line-height:1.6;white-space:pre-wrap;font-family:'Soria',sans-serif}.user{text-align:right;color:#1a1a1a;font-weight:500}.bot{text-align:left;color:#333;font-weight:400}
          #inputBox{display:flex;border-top:1px solid #e0e0e0;background:linear-gradient(135deg, #f8f9fa 0%, #e9ecef 100%)}
          #inputBox input{flex:1;padding:1.2em;border:none;background:#fff;font-size:1em;font-family:'Soria',sans-serif;font-weight:400}
          #inputBox input::placeholder{color:#888;font-family:'Soria',sans-serif}
          #inputBox button{padding:1.2em 1.8em;background:linear-gradient(135deg, #667eea 0%, #764ba2 100%);color:#fff;border:none;cursor:pointer;font-family:'Soria',sans-serif;font-weight:600;transition:transform 0.2s ease}
          #inputBox button:hover{transform:translateY(-1px)}
          .results{margin-top:1.5em;display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:1.5em}
          .result-card{background:linear-gradient(135deg, #ffffff 0%, #f8f9fa 100%);width:100%;padding:1.2em;border-radius:16px;box-shadow:0 8px 24px rgba(0,0,0,.08);display:flex;flex-direction:column;text-decoration:none;color:inherit;position:relative;transition:transform 0.3s ease,box-shadow 0.3s ease;border:1px solid rgba(255,255,255,.8);font-family:'Soria',sans-serif}
          .result-card:hover{transform:translateY(-4px);box-shadow:0 12px 32px rgba(0,0,0,.12)}
          .result-card img{width:100%;height:140px;object-fit:cover;border-radius:12px;margin-bottom:1em}
          .title{font-weight:700;margin-bottom:.5em;color:#1a1a1a;font-size:1.1em;font-family:'Soria',sans-serif}.attr{color:#555;margin-bottom:.4em;font-weight:500;font-size:.9em;font-family:'Soria',sans-serif}
          .attr-label{color:#777;font-weight:400;text-transform:uppercase;font-size:.75em;letter-spacing:0.5px}
          .match-reason{background:linear-gradient(135deg, #e3f2fd 0%, #f3e5f5 100%);padding:0.8em;border-radius:10px;margin-top:0.8em;font-size:0.85em;color:#1565c0;border-left:4px solid #42a5f5;font-family:'Soria',sans-serif;font-weight:500}
          .no-results{text-align:center;padding:3em;color:#666;font-style:italic;font-family:'Soria',sans-serif;font-weight:400}
          .duration-badge{display:inline-block;background:linear-gradient(135deg, #667eea 0%, #764ba2 100%);color:white;padding:0.3em 0.8em;border-radius:20px;font-size:0.8em;font-weight:600;margin-top:0.5em;font-family:'Soria',sans-serif}
          .list-item{margin:0.5em 0;display:flex;align-items:flex-start;font-family:'Soria',sans-serif}
          .list-number,.list-bullet,.list-dash{font-weight:700;color:#667eea;margin-right:0.5em;flex-shrink:0}
          .list-number{font-size:0.9em}
          .list-bullet{font-size:1.2em}
          .list-dash{font-size:1em}
          .message strong{font-weight:700;color:#1a1a1a;font-family:'Soria',sans-serif}
          .message em{font-style:italic;color:#333;font-family:'Soria',sans-serif}
          @keyframes blink{0%{opacity:.2}20%{opacity:1}100%{opacity:.2}}
          .dot{display:inline-block;width:6px;height:6px;margin:0 2px;background:#555;border-radius:50%;animation:blink 1s infinite}
          .dot:nth-child(2){animation-delay:.2s}.dot:nth-child(3){animation-delay:.4s}
          #chatToggle{position:fixed;bottom:20px;left:50%;transform:translateX(-50%);z-index:10000;cursor:pointer;display:none}
        </style>
        <div class="floating-chat" id="floatingChat">
          <div class="close-btn" id="closeChat">&times;</div>
          <div class="reset-btn" id="resetChat">&lt;&lt;</div>
          <div id="chat"></div>
          <div id="inputBox">
            <input id="userInput" type="text" placeholder="Ask for workout mixes…" autocomplete="off"/>
            <button id="sendButton">Search</button>
          </div>
        </div>`;
        document.body.appendChild(div);

        const toggle = document.createElement("div");
        toggle.id = "chatToggle";
        if (COLLAPSE_ICON.startsWith("http")) {
            toggle.innerHTML = `<img src="${COLLAPSE_ICON}" style="width:48px;height:48px"/>`;
        } else {
            toggle.textContent = COLLAPSE_ICON;
            toggle.style.fontSize = "48px";
        }
        document.body.appendChild(toggle);

        div.querySelector("#resetChat").onclick = () => {
            document.dispatchEvent(new CustomEvent("enhanced-fitrag:reset-context"));
            const chat = div.querySelector("#chat");
            chat.innerHTML = "";
            if (logoImg) {
                appendMessage(
                    div,
                    `<img src="${logoImg}" style="max-width:120px;display:block;margin:0 auto">`,
                    "bot"
                );
            }
            appendMessage(
                div,
                `Hi, I'm <b>${chatbotName}</b> — your ${companyName} mix finder. I only recommend actual mixes from our catalog. Ask me to find workout music!`,
                "bot"
            );
        };

        div.querySelector("#closeChat").onclick = () => {
            div.style.display = "none";
            toggle.style.display = "block";
        };
        toggle.onclick = () => {
            div.style.display = "flex";
            toggle.style.display = "none";
        };

        return div;
    }

    /* Format text with basic markdown-style formatting */
    const formatBotText = (text) => {
        return text
            // Bold text **text** or __text__
            .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
            .replace(/__(.*?)__/g, '<strong>$1</strong>')
            // Italic text *text* or _text_
            .replace(/\*(.*?)\*/g, '<em>$1</em>')
            .replace(/_(.*?)_/g, '<em>$1</em>')
            // Line breaks
            .replace(/\n\n/g, '<br><br>')
            .replace(/\n/g, '<br>')
            // Numbered lists
            .replace(/^(\d+)\.\s(.+)$/gm, '<div class="list-item"><span class="list-number">$1.</span> $2</div>')
            // Bullet points
            .replace(/^[-*]\s(.+)$/gm, '<div class="list-item"><span class="list-bullet">•</span> $1</div>')
            // Dash points
            .replace(/^-\s(.+)$/gm, '<div class="list-item"><span class="list-dash">–</span> $1</div>');
    };

    const appendMessage = (container, html, cls) => {
        const chat = container.querySelector("#chat");
        const el = document.createElement("div");
        el.className = `message ${cls}`;
        
        // Format bot messages for better display
        if (cls === 'bot' && typeof html === 'string' && !html.includes('<')) {
            el.innerHTML = formatBotText(html);
        } else {
            el.innerHTML = html;
        }
        
        chat.appendChild(el);
        chat.scrollTop = chat.scrollHeight;
        return el;
    };

    /* Format seconds to HH:MM:SS */
    const formatTime = (seconds) => {
        if (!seconds || isNaN(seconds)) return "Unknown";
        const hours = Math.floor(seconds / 3600);
        const minutes = Math.floor((seconds % 3600) / 60);
        const secs = seconds % 60;
        
        if (hours > 0) {
            return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
        } else {
            return `${minutes}:${secs.toString().padStart(2, '0')}`;
        }
    };

    /* Enhanced hit cards with selection reasoning */
    const appendCards = (container, hits, reasoning = {}) => {
        const imgKey = hitImageAttribute || "image_link";
        const urlKey = hitUrlAttribute || "url";
        const titleKey = hitTitleAttribute || "title";

        const chat = container.querySelector("#chat");
        const res = document.createElement("div");
        res.className = "results";

        if (!hits.length) {
            const noResults = document.createElement("div");
            noResults.className = "no-results";
            noResults.innerHTML = "No mixes found matching your criteria.<br>Try adjusting your search terms.";
            res.appendChild(noResults);
        } else {
            hits.forEach((h, index) => {
                const a = document.createElement("a");
                a.href = h[urlKey] || "#";
                a.target = "_blank";
                a.className = "result-card";

                if (h[imgKey]) {
                    const img = document.createElement("img");
                    img.src = h[imgKey];
                    img.alt = h[titleKey] || "Image";
                    a.appendChild(img);
                }

                const title = document.createElement("div");
                title.className = "title";
                title.textContent = h[titleKey] || "Untitled";
                a.appendChild(title);

                (attributesForHitCard.length ? attributesForHitCard : []).forEach((k) => {
                    if (h[k]) {
                        const d = document.createElement("div");
                        d.className = "attr";
                        
                        if (k === "total_time") {
                            d.innerHTML = `<span class="attr-label">Duration:</span> <span class="duration-badge">${formatTime(h[k])}</span>`;
                        } else if (k === "bpm") {
                            d.innerHTML = `<span class="attr-label">BPM:</span> ${h[k]}`;
                        } else if (k === "description") {
                            d.innerHTML = `<span class="attr-label">Style:</span> ${h[k]}`;
                        } else {
                            d.innerHTML = `<span class="attr-label">${k.toUpperCase()}:</span> ${h[k]}`;
                        }
                        a.appendChild(d);
                    }
                });

                // Add match reasoning if available
                if (reasoning[h.objectID]) {
                    const matchDiv = document.createElement("div");
                    matchDiv.className = "match-reason";
                    matchDiv.textContent = `Why selected: ${reasoning[h.objectID]}`;
                    a.appendChild(matchDiv);
                }

                res.appendChild(a);
            });
        }

        chat.appendChild(res);
        chat.scrollTop = chat.scrollHeight;
    };

    /* ─────────────── OpenAI helper ─────────────── */
    async function chatOpenAI(messages, temperature = 0.3) {
        const r = await fetch("https://api.openai.com/v1/chat/completions", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${OPENAI_API_KEY}`,
            },
            body: JSON.stringify({ model: "gpt-4o-mini", messages, temperature }),
        });
        const data = await r.json();
        if (!r.ok) throw new Error(data.error?.message || "OpenAI API error");
        return data.choices[0].message.content.trim();
    }

    /* Enhanced numeric filter extraction */
    async function extractNumericFilters(userText, allowedAttributes = []) {
        const messages = [
            {
                role: "system",
                content:
                    "Extract numeric constraints from a music/workout query. Consider duration hints: 'short workout'=<1800sec, 'quick session'=<900sec, 'long workout'=>3600sec, 'extended session'=>5400sec. Only use attributes provided. Return ONLY a JSON array of objects with keys: attribute (one of the provided), op (one of <, <=, >, >=, =), value (number). If none, return []. No prose.",
            },
            {
                role: "user",
                content: `Attributes: ${JSON.stringify(allowedAttributes)}
Query: ${userText}`,
            },
        ];

        let parsed = [];
        try {
            const raw = await chatOpenAI(messages, 0);
            parsed = JSON.parse(raw);
            if (!Array.isArray(parsed)) parsed = [];
        } catch {
            parsed = [];
        }

        const ops = new Set(["<", "<=", ">", ">=", "="]);
        const filters = (parsed || [])
            .filter(
                (f) =>
                    f &&
                    allowedAttributes.includes(f.attribute) &&
                    ops.has(f.op) &&
                    isFinite(Number(f.value))
            )
            .map((f) => `${f.attribute} ${f.op} ${Number(f.value)}`);

        return filters.join(" AND ");
    }

    /* ───────────── Main chat logic ───────────── */
    function setupChat(container) {
        const ctx = new ContextManager({
            key: CTX_LOCALSTORAGE_KEY,
            maxTurns: CTX_MAX_TURNS,
        });

        document.addEventListener("enhanced-fitrag:reset-context", () => ctx.clear());

        const input = container.querySelector("#userInput");
        const button = container.querySelector("#sendButton");
        const client = algoliasearch(ALGOLIA_APP_ID, ALGOLIA_API_KEY);

        if (logoImg) {
            appendMessage(
                container,
                `<img src="${logoImg}" style="max-width:120px;display:block;margin:0 auto">`,
                "bot"
            );
        }
        appendMessage(
            container,
            `Hi, I'm <b>${chatbotName}</b> — your ${companyName} mix finder. I only recommend actual mixes from our catalog. Ask me to find workout music!`,
            "bot"
        );

        async function handleSubmit() {
            const userText = input.value.trim();
            input.value = "";
            if (!userText) return;
            appendMessage(container, userText, "user");
            await ctx.addTurn({ role: "user", content: userText });
            
            const thinking = appendMessage(
                container,
                `<span class="dot"></span><span class="dot"></span><span class="dot"></span>`,
                "bot"
            );

            try {
                console.log("Starting search for:", userText);
                
                // Simplified: Direct Algolia search first
                const { results } = await client.search([
                    {
                        indexName: INDEX_NAME,
                        query: userText,
                        params: { hitsPerPage: maxSearchResults }
                    }
                ]);
                
                console.log("Algolia results:", results[0].hits.length, "hits found");
                
                let hits = results[0].hits;

                if (!hits.length) {
                    thinking.textContent =
                        "Let me search our catalog with broader terms to find some great workout mixes for you!";
                    // Try a broader search
                    const { results: broadResults } = await client.search([
                        {
                            indexName: INDEX_NAME,
                            query: "workout high energy",
                            params: { hitsPerPage: maxSearchResults }
                        }
                    ]);
                    hits = broadResults[0].hits.slice(0, maxHitsDisplay);
                    if (!hits.length) {
                        thinking.textContent = "Let me show you some of our most popular workout mixes!";
                        return;
                    }
                }

                const hitsForDisplay = hits.slice(0, maxHitsDisplay);
                console.log("Processing", hitsForDisplay.length, "hits for display");

                // Simplified system prompt
                const systemPrompt = `You are ${chatbotName} from ${companyName}. Recommend ONLY these mixes from our catalog. Be brief and positive.

Available mixes:
${hitsForDisplay.map((hit, index) => {
    const title = hit[hitTitleAttribute] || "Untitled";
    const bpm = hit.bpm || "Unknown BPM";
    const duration = hit.total_time ? formatTime(hit.total_time) : "Unknown";
    
    return `${index + 1}. "${title}" - ${bpm} BPM - ${duration}`;
}).join('\n')}

Give a short recommendation explaining why these mixes work for "${userText}".`;

                const messages = [
                    { role: "system", content: systemPrompt },
                    { role: "user", content: userText }
                ];

                console.log("Calling OpenAI API...");
                const answer = await chatOpenAI(messages, 0.3);
                console.log("Got OpenAI response:", answer.substring(0, 100) + "...");
                await ctx.addTurn({ role: "assistant", content: answer });

                // Simple response display
                thinking.innerHTML = answer;
                console.log("Displaying results...");
                setTimeout(() => {
                    appendCards(container, hitsForDisplay);
                    console.log("Cards displayed");
                }, 300);
            } catch (err) {
                thinking.textContent = "Error searching mixes: " + err.message;
            }
        }
        
        button.onclick = handleSubmit;
        input.addEventListener("keypress", (e) => {
            if (e.key === "Enter") handleSubmit();
        });
    }

    /* ───── Ensure Algolia client (Trusted Types-safe) ───── */
    function ensureAlgolia(cb) {
        if (typeof algoliasearch !== "undefined") return cb();
        const url =
            "https://cdn.jsdelivr.net/npm/algoliasearch/dist/algoliasearch-lite.umd.js";
        const s = document.createElement("script");
        if (window.trustedTypes?.createPolicy) {
            const policy = trustedTypes.createPolicy("algolia-cdn", {
                createScriptURL: (u) => u,
            });
            s.src = policy.createScriptURL(url);
        } else s.src = url;
        s.onload = cb;
        document.head.appendChild(s);
    }
    
    /* ─── boot chatbot ─── */
    ensureAlgolia(() => setupChat(injectUI()));
}