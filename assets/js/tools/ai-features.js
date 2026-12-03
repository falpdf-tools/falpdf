// FalPDF — Local AI Features (5 tools). All models run in the browser, no API keys, no signup.
// Models are LAZY-loaded only when the user clicks a Load button inside a tool.
// If a model or CDN fails, each tool shows the error and a working fallback — never a faked AI result.
(function(){
  var TF_URL = 'https://cdn.jsdelivr.net/npm/@xenova/transformers@2.17.2';
  var TF_UMD = 'https://cdn.jsdelivr.net/npm/@xenova/transformers@2.17.2/dist/transformers.min.js';
  var TESS_URL = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';

  function $ (id, root){ return root.querySelector('#' + id); }
  function setStatus(el, msg, ok){ if(el){ el.textContent = msg; el.className = 'status ' + (ok === false ? 'error' : ok === true ? 'ok' : ''); } }
  function addMsg(list, who, text){
    var d = document.createElement('div');
    d.style.cssText = 'margin:6px 0;padding:8px 10px;border-radius:8px;background:var(--card,#f4f4f4);';
    d.innerHTML = '<strong>' + (who === 'you' ? 'You' : 'AI') + ':</strong> ';
    d.appendChild(document.createTextNode(text));
    list.appendChild(d);
    list.scrollTop = list.scrollHeight;
  }
  function progressText(p){
    if(!p) return 'Loading model…';
    if(p.status === 'progress' && p.file) return 'Downloading ' + p.file + ' — ' + Math.round((p.progress || 0) * 100) + '%';
    if(p.status === 'done' && p.file) return 'Loaded ' + p.file;
    if(p.status === 'ready') return 'Model ready.';
    return p.status || 'Loading model…';
  }
  function loadTransformers(ctx, statusEl){
    // Try the specified CDN entry first, then the UMD bundle as a second attempt.
    return ctx.loadScript(TF_URL).catch(function(){ return ctx.loadScript(TF_UMD); }).then(function(){
      if(!window.transformers || typeof window.transformers.pipeline !== 'function'){
        throw new Error('Transformers.js loaded but the "transformers" global is missing.');
      }
      return window.transformers;
    });
  }
  var G = window.FalPDFGemini || null;
  function geminiBox(slug) { return G ? G.settingsHTML(slug) : ''; }
  function bindGemini(slug) { if (G) G.bindSettings(slug); }
  // True when Gemini is ready; otherwise opens AI settings, explains, and
  // returns false so the caller keeps its offline path.
  function geminiReady(slug, statusEl, offlineHint) {
    if (!G) { setStatus(statusEl, 'Gemini is not available on this page. ' + (offlineHint || ''), false); return false; }
    if (!G.isConfigured()) {
      G.needSetup(slug);
      setStatus(statusEl, 'AI mode needs a Gemini key first - enter it in AI (Gemini) settings above. ' + (offlineHint || ''), false);
      return false;
    }
    return true;
  }

  /* ------------------------------------------------------------------ */
  /* 1. Local AI Chat                                                    */
  /* ------------------------------------------------------------------ */
  FALPDF.register({
    slug: 'local-ai-chat',
    name: 'Local AI Chat',
    category: 'ai-features',
    desc: 'Chat with a small AI model in your browser',
    render: function(body, ctx){
      body.innerHTML =
        '<p class="status">Warning: this downloads a small AI model (~100–500 MB depending on the model). '
        + 'It may be slow on a slow connection and needs a modern device with enough free memory. '
        + 'Nothing is sent to a server — the model runs on your device. The optional Gemini chat (below) sends your messages to Google Gemini instead, with no download.</p>'
        + geminiBox('local-ai-chat')
        + '<p class="row"><button class="btn" id="local-ai-chat-load">Load model</button> '
        + '<button class="btn secondary" id="local-ai-chat-gemini">Use Gemini chat (AI)</button></p>'
        + '<p class="status" id="local-ai-chat-status" role="status">Model not loaded yet. Click “Load model” to start the download.</p>'
        + '<div id="local-ai-chat-messages" style="max-height:300px;overflow-y:auto;border:1px solid #ddd;border-radius:8px;padding:8px;margin:10px 0;"></div>'
        + '<p class="row"><input id="local-ai-chat-input" type="text" placeholder="Type a message…" disabled style="flex:1;min-width:200px;padding:8px;">'
        + ' <button class="btn" id="local-ai-chat-send" disabled>Send</button>'
        + ' <button class="btn secondary" id="local-ai-chat-clear">Clear</button></p>'
        + '<p class="status" id="local-ai-chat-mode"></p>';

      var statusEl = $('local-ai-chat-status', body), modeEl = $('local-ai-chat-mode', body);
      var loadBtn = $('local-ai-chat-load', body), sendBtn = $('local-ai-chat-send', body);
      var input = $('local-ai-chat-input', body), list = $('local-ai-chat-messages', body);
      var generator = null, fallback = false, busy = false, geminiMode = false;
      bindGemini('local-ai-chat');

      function enableChat(){ input.disabled = false; sendBtn.disabled = false; input.focus(); }

      function ruleReply(q){
        var s = q.toLowerCase();
        if(/\b(hi|hello|hey|salam|aoa|assalam)\b/.test(s)) return 'Hello! I am the offline fallback chat — a simple rule-based responder, not a neural model. Ask me about FalPDF tools, for example "how do I merge PDFs?"';
        if(/merge|combine/.test(s)) return 'To merge PDFs, use the "Merge PDF" tool: upload two or more PDF files, arrange them, and download one combined PDF — all in your browser.';
        if(/compress/.test(s)) return 'To shrink a PDF or image, use "Compress PDF" or "Image Compressor". They reduce file size locally without uploading anything.';
        if(/convert|jpg|png|pdf/.test(s)) return 'FalPDF can convert images to PDF ("JPG to PDF") and more. Pick the converter tool from the home page and your file never leaves your device.';
        if(/password|qr|count|word|json/.test(s)) return 'FalPDF has a Password Generator, QR Code Generator, Word Counter and JSON Formatter — all free, all running locally in your browser.';
        if(/help|what can you|tools/.test(s)) return 'I can answer simple questions about FalPDF tools: merging and compressing PDFs, converting images, QR codes, passwords and more. For a full AI answer, load the neural model above (needs internet and ~100–500 MB download).';
        if(/who are you|your name/.test(s)) return 'I am the Local AI Chat fallback on FalPDF — a small set of keyword rules running in your browser, clearly labelled because the neural model could not be loaded.';
        return 'I am the offline fallback chat, so I only understand a few topics (greetings, help, and questions about PDF/image/password/QR tools). Try asking "how do I merge PDFs?" — or load the neural model above for open-ended chat.';
      }

      function send(){
        var text = (input.value || '').trim();
        if(!text || busy) return;
        addMsg(list, 'you', text);
        input.value = '';
        if(fallback){
          addMsg(list, 'ai', ruleReply(text));
          return;
        }
        if(geminiMode){
          busy = true; sendBtn.disabled = true; setStatus(statusEl, 'Gemini is thinking…');
          G.generate({ prompt: 'You are a helpful assistant. Answer briefly and practically. If asked about FalPDF tools, explain them simply.\n\nUser: ' + text }).then(function(reply){
            addMsg(list, 'ai', reply);
            setStatus(statusEl, 'Answered by Gemini (AI mode).', true);
          }).catch(function(err){
            setStatus(statusEl, 'Gemini could not answer: ' + err.message, false);
            addMsg(list, 'ai', 'Sorry, Gemini could not answer (' + err.message + '). You can still load the local model, or use the offline fallback — try "how do I merge PDFs?"');
          }).finally(function(){ busy = false; sendBtn.disabled = false; input.focus(); });
          return;
        }
        if(!generator){ setStatus(statusEl, 'Model is not loaded yet.', false); return; }
        busy = true; sendBtn.disabled = true; setStatus(statusEl, 'AI is thinking…');
        var prompt = '<|im_start|>system\nYou are a helpful assistant.<|im_end|>\n<|im_start|>user\n' + text + '<|im_end|>\n<|im_start|>assistant\n';
        generator(prompt, { max_new_tokens: 120, temperature: 0.7, top_p: 0.9, do_sample: true }).then(function(out){
          var reply = (out && out[0] && out[0].generated_text) ? out[0].generated_text : '';
          if(reply.indexOf(prompt) === 0) reply = reply.slice(prompt.length);
          reply = reply.split('<|im_end|>')[0].trim() || '(The model returned an empty reply.)';
          addMsg(list, 'ai', reply);
          setStatus(statusEl, 'Model ready.', true);
        }).catch(function(err){
          setStatus(statusEl, 'Generation failed: ' + err.message, false);
          addMsg(list, 'ai', 'Sorry, the model failed to answer: ' + err.message);
        }).finally(function(){ busy = false; sendBtn.disabled = false; input.focus(); });
      }

      loadBtn.addEventListener('click', function(){
        loadBtn.disabled = true;
        setStatus(statusEl, 'Loading Transformers.js and the Qwen2-0.5B-Instruct model (~100–500 MB)…');
        loadTransformers(ctx, statusEl).then(function(tf){
          return tf.pipeline('text-generation', 'Xenova/Qwen2-0.5B-Instruct', {
            progress_callback: function(p){ setStatus(statusEl, progressText(p)); }
          });
        }).then(function(gen){
          generator = gen;
          setStatus(statusEl, 'Model ready — Qwen2-0.5B-Instruct is running in your browser.', true);
          modeEl.textContent = 'Neural model loaded: Xenova/Qwen2-0.5B-Instruct.';
          loadBtn.textContent = 'Model loaded';
          enableChat();
          addMsg(list, 'ai', 'Hello! I am a small AI model running entirely in your browser. What would you like to talk about?');
        }).catch(function(err){
          fallback = true;
          setStatus(statusEl, 'Model failed to load: ' + err.message + ' — switched to the offline fallback below.', false);
          modeEl.textContent = 'Offline fallback — not a neural model. Replies come from a small set of keyword rules in this page.';
          loadBtn.textContent = 'Model failed — using fallback';
          enableChat();
          addMsg(list, 'ai', 'The neural model could not be loaded (' + err.message + '). I am the offline fallback chat instead — I can answer simple questions about FalPDF tools. Try "how do I merge PDFs?"');
        });
      });

      $('local-ai-chat-gemini', body).addEventListener('click', function(){
        if(!geminiReady('local-ai-chat', statusEl, 'You can still load the local model, or use the offline fallback.')) return;
        geminiMode = true;
        setStatus(statusEl, 'Gemini chat ready — your messages are sent to Google Gemini.', true);
        modeEl.textContent = 'AI (Gemini) — no model download. Messages are sent to Google Gemini.';
        loadBtn.textContent = 'Gemini chat active';
        enableChat();
        addMsg(list, 'ai', 'Hello! I am Gemini, chatting through FalPDF. Your messages are sent to Google Gemini — no model download needed. What would you like to talk about?');
      });

      sendBtn.addEventListener('click', send);
      input.addEventListener('keydown', function(e){ if(e.key === 'Enter') send(); });
      $('local-ai-chat-clear', body).addEventListener('click', function(){ list.innerHTML = ''; });
    }
  });

  /* ------------------------------------------------------------------ */
  /* 2. Audio to Text (Whisper)                                          */
  /* ------------------------------------------------------------------ */
  FALPDF.register({
    slug: 'audio-to-text',
    name: 'Audio to Text',
    category: 'ai-features',
    desc: 'Transcribe uploaded audio in your browser',
    render: function(body, ctx){
      body.innerHTML =
        '<p class="status">Warning: this downloads the Whisper-tiny speech model (~150 MB). '
        + 'It may be slow on a slow connection and needs a modern device. Whisper mode keeps your audio in your browser — the optional Gemini mode (below) sends the audio to Google Gemini instead.</p>'
        + geminiBox('audio-to-text')
        + '<p class="row"><input id="audio-to-text-file" type="file" accept="audio/*">'
        + ' <button class="btn" id="audio-to-text-run">Load Whisper-tiny &amp; transcribe</button>'
        + ' <button class="btn secondary" id="audio-to-text-gemini">Transcribe with Gemini (AI)</button></p>'
        + '<p class="status" id="audio-to-text-status" role="status">Choose an audio file first, then click the button.</p>'
        + '<p class="status" id="audio-to-text-fallback"></p>'
        + '<textarea id="audio-to-text-out" rows="8" style="width:100%;" placeholder="Transcript will appear here…" readonly></textarea>'
        + '<p class="row"><button class="btn secondary" id="audio-to-text-copy">Copy</button>'
        + ' <button class="btn secondary" id="audio-to-text-dl">Download .txt</button></p>';

      var statusEl = $('audio-to-text-status', body), fbEl = $('audio-to-text-fallback', body);
      var fileInput = $('audio-to-text-file', body), runBtn = $('audio-to-text-run', body);
      var out = $('audio-to-text-out', body);
      var transcriber = null, url = null;
      bindGemini('audio-to-text');

      runBtn.addEventListener('click', function(){
        var file = fileInput.files && fileInput.files[0];
        if(!file){ setStatus(statusEl, 'Please choose an audio file first.', false); return; }
        runBtn.disabled = true;
        setStatus(statusEl, 'Loading Transformers.js and Whisper-tiny (~150 MB)…');
        var load = transcriber
          ? Promise.resolve(transcriber)
          : loadTransformers(ctx, statusEl).then(function(tf){
              return tf.pipeline('automatic-speech-recognition', 'Xenova/whisper-tiny', {
                progress_callback: function(p){ setStatus(statusEl, progressText(p)); }
              });
            });
        load.then(function(t){
          transcriber = t;
          setStatus(statusEl, 'Model ready. Transcribing "' + file.name + '"…');
          if(url) URL.revokeObjectURL(url);
          url = URL.createObjectURL(file);
          return transcriber(url);
        }).then(function(res){
          var text = (res && res.text) ? res.text.trim() : '';
          out.value = text || '(No speech was detected in this audio.)';
          setStatus(statusEl, 'Transcription complete.', true);
        }).catch(function(err){
          setStatus(statusEl, 'Whisper failed: ' + err.message, false);
          fbEl.innerHTML = 'Fallback: the Whisper model could not be loaded, so no transcript was created. '
            + 'You can use your microphone instead — your browser’s built-in speech recognition transcribes live voice: '
            + '<a href="#/speech-to-text">Use microphone dictation instead</a>.';
        }).finally(function(){ runBtn.disabled = false; });
      });

      var audioGemBtn = $('audio-to-text-gemini', body);
      audioGemBtn.addEventListener('click', function(){
        var file = fileInput.files && fileInput.files[0];
        if(!file){ setStatus(statusEl, 'Please choose an audio file first.', false); return; }
        if(!geminiReady('audio-to-text', statusEl, 'The Whisper model path below still works.')) return;
        var sizeErr = G.checkMedia(file);
        if(sizeErr){ setStatus(statusEl, sizeErr, false); return; }
        audioGemBtn.disabled = true;
        setStatus(statusEl, 'Sending your audio to Gemini… (AI mode)');
        G.fileToMedia(file).then(function(media){
          return G.generate({ prompt: 'Transcribe the speech in this audio file. Return only the transcript, no explanation. If there is no speech, reply with exactly: (No speech was detected in this audio.)', media: media });
        }).then(function(text){
          out.value = text || '(No speech was detected in this audio.)';
          setStatus(statusEl, 'Transcription by Gemini (AI mode).', true);
        }).catch(function(err){
          setStatus(statusEl, 'Gemini could not transcribe: ' + err.message + ' The Whisper model path is still available — use "Load Whisper-tiny & transcribe".', false);
        }).finally(function(){ audioGemBtn.disabled = false; });
      });

      $('audio-to-text-copy', body).addEventListener('click', function(){
        if(!out.value){ setStatus(statusEl, 'Nothing to copy yet.', false); return; }
        if(navigator.clipboard && navigator.clipboard.writeText){
          navigator.clipboard.writeText(out.value).then(function(){ setStatus(statusEl, 'Transcript copied.', true); });
        } else { out.select(); document.execCommand('copy'); setStatus(statusEl, 'Transcript copied.', true); }
      });
      $('audio-to-text-dl', body).addEventListener('click', function(){
        if(!out.value){ setStatus(statusEl, 'Nothing to download yet.', false); return; }
        ctx.downloadText(out.value, 'transcript.txt', 'text/plain');
        setStatus(statusEl, 'Transcript is ready to download — rename it below and click Download.', true);
      });
    }
  });

  /* ------------------------------------------------------------------ */
  /* 3. Speech to Text (Web Speech API)                                  */
  /* ------------------------------------------------------------------ */
  FALPDF.register({
    slug: 'speech-to-text',
    name: 'Speech to Text',
    category: 'ai-features',
    desc: 'Voice typing with your microphone',
    render: function(body, ctx){
      body.innerHTML =
        '<p class="status">Uses your browser’s built-in speech recognition — no model download, no signup. '
        + 'Works in Chrome and Edge. Your voice is processed by your browser’s speech service.</p>'
        + '<p class="row"><label for="speech-to-text-lang">Language:</label> '
        + '<select id="speech-to-text-lang"><option value="en-US">English (US)</option>'
        + '<option value="ur-PK">Urdu (Pakistan)</option><option value="en-GB">English (UK)</option></select>'
        + ' <button class="btn" id="speech-to-text-start">Start listening</button>'
        + ' <button class="btn secondary" id="speech-to-text-stop" disabled>Stop</button></p>'
        + '<p class="status" id="speech-to-text-status" role="status"></p>'
        + '<p><em id="speech-to-text-interim" style="color:#888;"></em></p>'
        + '<textarea id="speech-to-text-out" rows="8" style="width:100%;" placeholder="Your speech will appear here as text…"></textarea>'
        + '<p class="row"><button class="btn secondary" id="speech-to-text-copy">Copy</button>'
        + ' <button class="btn secondary" id="speech-to-text-dl">Download .txt</button>'
        + ' <button class="btn secondary" id="speech-to-text-clear">Clear</button></p>';

      var statusEl = $('speech-to-text-status', body);
      var startBtn = $('speech-to-text-start', body), stopBtn = $('speech-to-text-stop', body);
      var out = $('speech-to-text-out', body), interim = $('speech-to-text-interim', body);
      var langSel = $('speech-to-text-lang', body);
      var SR = window.SpeechRecognition || window.webkitSpeechRecognition;

      if(!SR){
        setStatus(statusEl, 'Speech recognition is not supported in this browser. It works in Google Chrome and Microsoft Edge on desktop and Android — please open this tool in Chrome or Edge and allow microphone access.', false);
        startBtn.disabled = true; stopBtn.disabled = true;
        return;
      }
      setStatus(statusEl, 'Ready. Click “Start listening” and allow microphone access when asked.');

      var rec = new SR();
      rec.continuous = true;
      rec.interimResults = true;
      var listening = false;

      rec.onresult = function(e){
        var finalText = '', interimText = '';
        for(var i = e.resultIndex; i < e.results.length; i++){
          var r = e.results[i];
          if(r.isFinal) finalText += r[0].transcript;
          else interimText += r[0].transcript;
        }
        if(finalText){
          out.value += (out.value && !/\s$/.test(out.value) ? ' ' : '') + finalText;
          interim.textContent = '';
        }
        if(interimText) interim.textContent = interimText;
      };
      rec.onerror = function(e){
        var msg = 'Speech recognition error: ' + (e.error || 'unknown');
        if(e.error === 'not-allowed') msg = 'Microphone access was denied. Allow microphone access in your browser’s site settings and try again.';
        if(e.error === 'no-speech') msg = 'No speech was heard. Try speaking closer to the microphone.';
        if(e.error === 'network') msg = 'Speech recognition needs an internet connection (Chrome sends audio to Google’s speech service). Check your connection and try again.';
        setStatus(statusEl, msg, false);
        listening = false; startBtn.disabled = false; stopBtn.disabled = true;
      };
      rec.onend = function(){
        if(listening){ try { rec.start(); } catch(e){ /* user stopped meanwhile */ } }
        else { startBtn.disabled = false; stopBtn.disabled = true; }
      };

      startBtn.addEventListener('click', function(){
        rec.lang = langSel.value;
        try {
          rec.start();
          listening = true;
          setStatus(statusEl, 'Listening… speak now. (' + langSel.value + ')', true);
          startBtn.disabled = true; stopBtn.disabled = false;
        } catch(err){ setStatus(statusEl, 'Could not start listening: ' + err.message, false); }
      });
      stopBtn.addEventListener('click', function(){
        listening = false;
        try { rec.stop(); } catch(e){ /* already stopped */ }
        interim.textContent = '';
        setStatus(statusEl, 'Stopped. Your text is in the box above — copy or download it.');
        startBtn.disabled = false; stopBtn.disabled = true;
      });
      $('speech-to-text-copy', body).addEventListener('click', function(){
        if(!out.value){ setStatus(statusEl, 'Nothing to copy yet — start listening first.', false); return; }
        if(navigator.clipboard && navigator.clipboard.writeText){
          navigator.clipboard.writeText(out.value).then(function(){ setStatus(statusEl, 'Text copied.', true); });
        } else { out.select(); document.execCommand('copy'); setStatus(statusEl, 'Text copied.', true); }
      });
      $('speech-to-text-dl', body).addEventListener('click', function(){
        if(!out.value){ setStatus(statusEl, 'Nothing to download yet.', false); return; }
        ctx.downloadText(out.value, 'dictation.txt', 'text/plain');
        setStatus(statusEl, 'Text is ready to download — rename it below and click Download.', true);
      });
      $('speech-to-text-clear', body).addEventListener('click', function(){ out.value = ''; interim.textContent = ''; });
    }
  });

  /* ------------------------------------------------------------------ */
  /* 4. Image to Text (OCR — Tesseract.js)                               */
  /* ------------------------------------------------------------------ */
  FALPDF.register({
    slug: 'image-to-text',
    name: 'Image to Text (OCR)',
    category: 'ai-features',
    desc: 'Extract text from images (OCR)',
    render: function(body, ctx){
      body.innerHTML =
        '<p class="status">Runs Tesseract.js OCR in your browser — no signup, no upload. '
        + 'The OCR engine (~a few MB plus a language data file) downloads from a CDN the first time you run it. '
        + 'The optional Gemini mode (below) sends the image to Google Gemini instead.</p>'
        + geminiBox('image-to-text')
        + '<p class="row"><input id="image-to-text-file" type="file" accept="image/*"> '
        + '<label for="image-to-text-lang">Language:</label> '
        + '<select id="image-to-text-lang"><option value="eng">English</option><option value="urd">Urdu</option>'
        + '<option value="spa">Spanish</option><option value="fra">French</option></select>'
        + ' <button class="btn" id="image-to-text-run">Run OCR</button>'
        + ' <button class="btn secondary" id="image-to-text-gemini">Read text with Gemini (AI)</button></p>'
        + '<p class="status" id="image-to-text-status" role="status">Choose an image first, then click “Run OCR”.</p>'
        + '<p><img id="image-to-text-preview" alt="" style="max-width:100%;max-height:240px;display:none;border:1px solid #ddd;border-radius:8px;"></p>'
        + '<textarea id="image-to-text-out" rows="8" style="width:100%;" placeholder="Extracted text will appear here…" readonly></textarea>'
        + '<p class="row"><button class="btn secondary" id="image-to-text-copy">Copy</button>'
        + ' <button class="btn secondary" id="image-to-text-dl">Download .txt</button></p>';

      var statusEl = $('image-to-text-status', body);
      var fileInput = $('image-to-text-file', body), runBtn = $('image-to-text-run', body);
      var langSel = $('image-to-text-lang', body), out = $('image-to-text-out', body);
      var preview = $('image-to-text-preview', body);
      bindGemini('image-to-text');

      fileInput.addEventListener('change', function(){
        var f = fileInput.files && fileInput.files[0];
        if(!f){ preview.style.display = 'none'; return; }
        preview.src = URL.createObjectURL(f);
        preview.style.display = '';
      });

      runBtn.addEventListener('click', function(){
        var file = fileInput.files && fileInput.files[0];
        if(!file){ setStatus(statusEl, 'Please choose an image first.', false); return; }
        runBtn.disabled = true;
        setStatus(statusEl, 'Loading Tesseract.js OCR engine…');
        ctx.loadScript(TESS_URL).then(function(){
          if(!window.Tesseract || typeof window.Tesseract.recognize !== 'function'){
            throw new Error('Tesseract.js loaded but the "Tesseract" global is missing.');
          }
          setStatus(statusEl, 'OCR engine loaded. Reading text (' + langSel.value + ')…');
          return window.Tesseract.recognize(file, langSel.value, {
            logger: function(m){
              if(m && m.status === 'recognizing text' && typeof m.progress === 'number'){
                setStatus(statusEl, 'Recognizing text… ' + Math.round(m.progress * 100) + '%');
              } else if(m && m.status){
                setStatus(statusEl, m.status + (typeof m.progress === 'number' ? ' — ' + Math.round(m.progress * 100) + '%' : ''));
              }
            }
          });
        }).then(function(result){
          var text = (result && result.data && result.data.text) ? result.data.text.trim() : '';
          out.value = text || '(No text was found in this image.)';
          setStatus(statusEl, text ? 'OCR complete.' : 'OCR finished — no text was found in this image.', true);
        }).catch(function(err){
          setStatus(statusEl, 'OCR failed: ' + err.message + ' — check your internet connection (the OCR engine and language data load from a CDN) and try again.', false);
        }).finally(function(){ runBtn.disabled = false; });
      });

      var ocrGemBtn = $('image-to-text-gemini', body);
      ocrGemBtn.addEventListener('click', function(){
        var file = fileInput.files && fileInput.files[0];
        if(!file){ setStatus(statusEl, 'Please choose an image first.', false); return; }
        if(!geminiReady('image-to-text', statusEl, 'OCR (Tesseract) below still works.')) return;
        var sizeErr = G.checkMedia(file);
        if(sizeErr){ setStatus(statusEl, sizeErr, false); return; }
        ocrGemBtn.disabled = true;
        setStatus(statusEl, 'Sending your image to Gemini… (AI mode)');
        G.fileToMedia(file).then(function(media){
          return G.generate({ prompt: 'Read all text visible in this image. Return only the text, keeping line breaks where sensible. If there is no text, reply with exactly: (No text was found in this image.)', media: media });
        }).then(function(text){
          out.value = text;
          setStatus(statusEl, 'Text read with Gemini (AI mode).', true);
        }).catch(function(err){
          setStatus(statusEl, 'Gemini could not read the image: ' + err.message + ' OCR (Tesseract) is still available — click "Run OCR".', false);
        }).finally(function(){ ocrGemBtn.disabled = false; });
      });

      $('image-to-text-copy', body).addEventListener('click', function(){
        if(!out.value){ setStatus(statusEl, 'Nothing to copy yet.', false); return; }
        if(navigator.clipboard && navigator.clipboard.writeText){
          navigator.clipboard.writeText(out.value).then(function(){ setStatus(statusEl, 'Text copied.', true); });
        } else { out.select(); document.execCommand('copy'); setStatus(statusEl, 'Text copied.', true); }
      });
      $('image-to-text-dl', body).addEventListener('click', function(){
        if(!out.value){ setStatus(statusEl, 'Nothing to download yet.', false); return; }
        ctx.downloadText(out.value, 'ocr-text.txt', 'text/plain');
        setStatus(statusEl, 'Text is ready to download — rename it below and click Download.', true);
      });
    }
  });

  /* ------------------------------------------------------------------ */
  /* 5. AI Image Description (ViT-GPT2 captioning)                       */
  /* ------------------------------------------------------------------ */
  FALPDF.register({
    slug: 'ai-image-description',
    name: 'AI Image Description',
    category: 'ai-features',
    desc: 'Describe an image with a local AI model',
    render: function(body, ctx){
      body.innerHTML =
        '<p class="status">Warning: this downloads an image-captioning model (~500 MB or more). '
        + 'It may be slow on a slow connection and needs a modern device with enough free memory. '
        + 'The model path keeps your image in your browser. The optional Gemini mode (below) sends the image to Google Gemini instead.</p>'
        + geminiBox('ai-image-description')
        + '<p class="row"><input id="ai-image-description-file" type="file" accept="image/*">'
        + ' <button class="btn" id="ai-image-description-run">Load model &amp; describe</button>'
        + ' <button class="btn secondary" id="ai-image-description-gemini">Describe with Gemini (AI)</button></p>'
        + '<p class="status" id="ai-image-description-status" role="status">Choose an image first, then click the button.</p>'
        + '<p><img id="ai-image-description-preview" alt="" style="max-width:100%;max-height:280px;display:none;border:1px solid #ddd;border-radius:8px;"></p>'
        + '<div class="output" id="ai-image-description-out" style="min-height:60px;"></div>'
        + '<p class="status" id="ai-image-description-mode"></p>';

      var statusEl = $('ai-image-description-status', body), modeEl = $('ai-image-description-mode', body);
      var fileInput = $('ai-image-description-file', body), runBtn = $('ai-image-description-run', body);
      var preview = $('ai-image-description-preview', body), out = $('ai-image-description-out', body);
      var captioner = null, imgUrl = null;
      bindGemini('ai-image-description');

      fileInput.addEventListener('change', function(){
        var f = fileInput.files && fileInput.files[0];
        if(!f){ preview.style.display = 'none'; return; }
        if(imgUrl) URL.revokeObjectURL(imgUrl);
        imgUrl = URL.createObjectURL(f);
        preview.src = imgUrl;
        preview.style.display = '';
        out.innerHTML = '';
        modeEl.textContent = '';
      });

      function localAnalysis(file){
        // Real, measured properties of the image — never an invented caption.
        var img = new Image();
        img.onload = function(){
          var w = img.naturalWidth, h = img.naturalHeight;
          var canvas = document.createElement('canvas');
          var sw = 48, sh = Math.max(1, Math.round(48 * h / w));
          canvas.width = sw; canvas.height = sh;
          var c2 = canvas.getContext('2d');
          c2.drawImage(img, 0, 0, sw, sh);
          var data;
          try { data = c2.getImageData(0, 0, sw, sh).data; }
          catch(e){ data = null; }
          var buckets = {}, totalLum = 0, n = 0;
          if(data){
            for(var i = 0; i < data.length; i += 4){
              var r = data[i], g = data[i + 1], b = data[i + 2];
              totalLum += 0.2126 * r + 0.7152 * g + 0.0722 * b;
              n++;
              var key = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5);
              buckets[key] = (buckets[key] || 0) + 1;
            }
          }
          var top = Object.keys(buckets).map(function(k){
            var v = parseInt(k, 10);
            var rr = ((v >> 6) & 7) * 32 + 16, gg = ((v >> 3) & 7) * 32 + 16, bb = (v & 7) * 32 + 16;
            return { hex: '#' + [rr, gg, bb].map(function(x){ var s = x.toString(16); return s.length === 1 ? '0' + s : s; }).join(''), count: buckets[k] };
          }).sort(function(a, b){ return b.count - a.count; }).slice(0, 5);
          var brightness = n ? Math.round(totalLum / n) : null;
          var brightWord = brightness === null ? 'unknown' : brightness < 60 ? 'dark' : brightness < 160 ? 'medium brightness' : 'bright';
          var kb = (file.size / 1024).toFixed(1);
          var html = '<p><strong>Local analysis fallback — not a neural caption.</strong> The captioning model could not be loaded, so here is what can be measured directly from your image:</p>'
            + '<ul><li>Dimensions: ' + w + ' × ' + h + ' px (' + (w > h ? 'landscape' : h > w ? 'portrait' : 'square') + ')</li>'
            + '<li>File: ' + ctx.esc(file.name) + ' — ' + kb + ' KB (' + ctx.esc(file.type || 'unknown type') + ')</li>'
            + '<li>Overall brightness: ' + brightWord + (brightness !== null ? ' (average luminance ' + brightness + ' / 255)' : '') + '</li>'
            + '<li>Dominant colours: ' + (top.length ? top.map(function(t){ return '<span style="display:inline-block;width:14px;height:14px;border-radius:3px;background:' + t.hex + ';vertical-align:-2px;"></span> ' + t.hex; }).join(', ') : 'could not be sampled') + '</li></ul>'
            + '<p>No caption was generated — this fallback does not guess what the image shows.</p>';
          out.innerHTML = html;
          modeEl.textContent = 'Local analysis fallback — not a neural caption.';
        };
        img.onerror = function(){
          out.innerHTML = '<p><strong>Local analysis fallback — not a neural caption.</strong> The image could not be read for analysis either.</p>';
        };
        img.src = imgUrl;
      }

      runBtn.addEventListener('click', function(){
        var file = fileInput.files && fileInput.files[0];
        if(!file){ setStatus(statusEl, 'Please choose an image first.', false); return; }
        runBtn.disabled = true;
        setStatus(statusEl, 'Loading Transformers.js and the ViT-GPT2 captioning model (~500 MB+)…');
        var load = captioner
          ? Promise.resolve(captioner)
          : loadTransformers(ctx, statusEl).then(function(tf){
              return tf.pipeline('image-to-text', 'Xenova/vit-gpt2-image-captioning', {
                progress_callback: function(p){ setStatus(statusEl, progressText(p)); }
              });
            });
        load.then(function(c){
          captioner = c;
          setStatus(statusEl, 'Model ready. Describing your image…');
          return captioner(imgUrl);
        }).then(function(res){
          var caption = (res && res[0] && res[0].generated_text) ? res[0].generated_text.trim() : '';
          if(!caption) throw new Error('The model returned an empty caption.');
          out.innerHTML = '<p><strong>AI caption:</strong></p><p>' + ctx.esc(caption) + '</p>';
          modeEl.textContent = 'Neural caption from Xenova/vit-gpt2-image-captioning, running in your browser.';
          setStatus(statusEl, 'Description complete.', true);
        }).catch(function(err){
          setStatus(statusEl, 'Captioning model failed: ' + err.message + ' — showing local image analysis instead.', false);
          localAnalysis(file);
        }).finally(function(){ runBtn.disabled = false; });
      });

      var descGemBtn = $('ai-image-description-gemini', body);
      descGemBtn.addEventListener('click', function(){
        var file = fileInput.files && fileInput.files[0];
        if(!file){ setStatus(statusEl, 'Please choose an image first.', false); return; }
        if(!geminiReady('ai-image-description', statusEl, 'The captioning model path below still works.')) return;
        var sizeErr = G.checkMedia(file);
        if(sizeErr){ setStatus(statusEl, sizeErr, false); return; }
        descGemBtn.disabled = true;
        setStatus(statusEl, 'Sending your image to Gemini… (AI mode)');
        G.fileToMedia(file).then(function(media){
          return G.generate({ prompt: 'Describe this image in 2-3 clear sentences: what it shows, the main subjects, and the setting. Do not invent details you cannot see.', media: media });
        }).then(function(caption){
          out.innerHTML = '<p><strong>AI caption (Gemini):</strong></p><p>' + ctx.esc(caption) + '</p>';
          modeEl.textContent = 'AI caption from Google Gemini.';
          setStatus(statusEl, 'Description complete (Gemini).', true);
        }).catch(function(err){
          setStatus(statusEl, 'Gemini could not describe the image: ' + err.message + ' — showing local image analysis instead.', false);
          localAnalysis(file);
        }).finally(function(){ descGemBtn.disabled = false; });
      });
    }
  });
})();
