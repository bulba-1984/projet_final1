/*
  script.js
  - Uses iTunes Search API (no key) for music previews
    docs: https://developer.apple.com/library/archive/documentation/AudioVideo/Conceptual/iTuneSearchAPI/
  - Uses OMDb for movies (requires API key): https://www.omdbapi.com/
*/

document.addEventListener('DOMContentLoaded', () => {

  // ---------- CONFIG ----------
  const OMDB_API_KEY = 'd827173f'; // <-- replace with your OMDb API key
  const ITUNES_BASE = 'https://itunes.apple.com/search';

  // simple selector
  const $ = sel => document.querySelector(sel);

  // ---------- THEME auto ----------
  const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  if (prefersDark) document.documentElement.classList.remove('light');
  else document.documentElement.classList.add('light');

  // ---------- TO-DO (localStorage) ----------
  const TASK_KEY = 'pf_tasks_api_v1';
  const taskInput = $('#taskInput'), addTask = $('#addTask'), taskList = $('#taskList'), todoCount = $('#todoCount'), clearDone = $('#clearDone');

  let tasks = JSON.parse(localStorage.getItem(TASK_KEY) || '[]');

  function saveTasks(){ localStorage.setItem(TASK_KEY, JSON.stringify(tasks)); renderTasks(); }

  function renderTasks(){
    taskList.innerHTML = '';
    tasks.forEach((t, idx) => {
      const li = document.createElement('li');
      const txt = document.createElement('div');
      txt.textContent = t.text;
      if (t.done){ txt.style.opacity = '0.6'; txt.style.textDecoration = 'line-through'; }
      const actions = document.createElement('div');
      actions.style.display = 'flex';
      actions.style.gap = '8px';
      const doneBtn = document.createElement('button'); doneBtn.className='ghost'; doneBtn.textContent = t.done ? '✔' : '☑';
      const delBtn = document.createElement('button'); delBtn.className='ghost'; delBtn.textContent = '🗑';
      doneBtn.onclick = (e) => { e.stopPropagation(); tasks[idx].done = !tasks[idx].done; saveTasks(); };
      delBtn.onclick = (e) => { e.stopPropagation(); tasks.splice(idx,1); saveTasks(); };
      actions.appendChild(doneBtn); actions.appendChild(delBtn);
      li.appendChild(txt); li.appendChild(actions);
      taskList.appendChild(li);
    });
    todoCount.textContent = tasks.length + (tasks.length>1 ? ' tâches' : ' tâche');
  }

  addTask.addEventListener('click', () => {
    const v = taskInput.value.trim(); if (!v) return taskInput.focus();
    tasks.unshift({ text: v, done: false, created: Date.now() });
    taskInput.value = '';
    saveTasks();
  });

  taskInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') addTask.click(); });
  clearDone.addEventListener('click', () => { tasks = tasks.filter(t => !t.done); saveTasks(); });

  renderTasks();

  // ---------- Music: iTunes Search ----------
  const musicSearch = $('#musicSearch'), searchMusic = $('#searchMusic'), musicResults = $('#musicResults'), playFirst = $('#playFirst');

  async function searchItunes(term){
    const params = new URLSearchParams({ term: term, media: 'music', limit: '8', entity: 'musicTrack', country: 'US' });
    const url = ITUNES_BASE + '?' + params.toString();
    try{
      const res = await fetch(url);
      if(!res.ok) throw new Error('iTunes fetch failed: ' + res.status);
      const data = await res.json();
      return data.results || [];
    }catch(err){
      console.error(err);
      return [];
    }
  }

  function renderItunes(results){
    musicResults.innerHTML = '';
    if(!results.length){ musicResults.innerHTML = '<div class="result-item">Aucun résultat iTunes</div>'; return; }
    results.forEach((r, i) => {
      const row = document.createElement('div'); row.className = 'result-item';
      const left = document.createElement('div'); left.innerHTML = `<strong>${r.trackName || r.collectionName}</strong><div style="font-size:.85rem;opacity:.85">${r.artistName} • ${r.collectionName || ''}</div>`;
      const right = document.createElement('div');
      // preview url exists on many tracks
      const play = document.createElement('button'); play.className='ghost'; play.textContent='▶';
      play.onclick = async () => {
        // play preview if available
        if(r.previewUrl){
          try{
            if (window._previewAudio){ window._previewAudio.pause(); window._previewAudio = null; }
            const a = new Audio(r.previewUrl); window._previewAudio = a; a.play();
            play.textContent = '⏸';
            a.onended = () => play.textContent = '▶';
          }catch(e){ console.error(e); alert('Impossible de jouer la preview'); }
        } else alert('Aucune preview disponible pour ce résultat.');
      };
      const open = document.createElement('a'); open.href = r.trackViewUrl || r.collectionViewUrl || '#'; open.target='_blank'; open.textContent = ''; open.style.marginLeft='8px';
      right.appendChild(play); right.appendChild(open);
      row.appendChild(left); row.appendChild(right);
      // small appear animation
      row.style.opacity=0; row.style.transform='translateX(-12px)';
      setTimeout(()=>{ row.style.opacity=1; row.style.transform='translateX(0)'; }, i*80);
      musicResults.appendChild(row);
    });
  }

  searchMusic.addEventListener('click', async () => {
    const q = musicSearch.value.trim();
    if(!q) return musicSearch.focus();
    musicResults.innerHTML = '<div class="result-item">Recherche…</div>';
    const res = await searchItunes(q);
    renderItunes(res);
  });

  playFirst.addEventListener('click', async () => {
    const q = musicSearch.value.trim() || 'top hits';
    const res = await searchItunes(q);
    if(res.length) renderItunes([res[0]]);
    else musicResults.innerHTML = '<div class="result-item">Pas de résultats</div>';
  });

  // ---------- Movies: OMDb ----------
  const movieSearch = $('#movieSearch'), searchMovie = $('#searchMovie'), movieResults = $('#movieResults'), randMovie = $('#randMovie');

  async function searchOMDb(term){
    if(!OMDB_API_KEY) {
  console.warn('OMDb API key missing — set OMDB_API_KEY in script.js');
  return { Error: 'Missing API key' };
}
    const params = new URLSearchParams({ apikey: OMDB_API_KEY, s: term, type: 'movie' });
    const url = 'https://www.omdbapi.com/?' + params.toString();
    try{
      const res = await fetch(url);
      if(!res.ok) throw new Error('OMDb fetch failed: ' + res.status);
      return await res.json();
    }catch(err){
      console.error(err);
      return { Error: err.message };
    }
  }

  function renderOMDb(response){
    movieResults.innerHTML = '';
    if(response.Error) { movieResults.innerHTML = `<div class="result-item">${response.Error}</div>`; return; }
    const list = response.Search || [];
    if(!list.length){ movieResults.innerHTML = '<div class="result-item">Aucun film trouvé</div>'; return; }
    list.forEach((m,i) => {
      const row = document.createElement('div'); row.className='result-item';
      row.innerHTML = `<div><strong>${m.Title}</strong><div style="font-size:.85rem;opacity:.85">${m.Year} • ${m.Type}</div></div>`;
      const more = document.createElement('button'); more.className='ghost'; more.textContent='ℹ️';
      more.onclick = async () => {
        // fetch details by imdbID
        const detailUrl = 'https://www.omdbapi.com/?' + new URLSearchParams({ apikey: OMDB_API_KEY, i: m.imdbID, plot: 'short' });
        const res = await fetch(detailUrl); const data = await res.json();
        alert(`${data.Title} (${data.Year})\nGenre: ${data.Genre}\nIMDb: ${data.imdbRating}\n\n${data.Plot}`);
      };
      row.appendChild(more);
      row.style.opacity=0; row.style.transform='translateX(-12px)';
      setTimeout(()=>{ row.style.opacity=1; row.style.transform='translateX(0)'; }, i*90);
      movieResults.appendChild(row);
    });
  }

  searchMovie.addEventListener('click', async () => {
    const q = movieSearch.value.trim();
    if(!q) return movieSearch.focus();
    movieResults.innerHTML = '<div class="result-item">Recherche…</div>';
    const res = await searchOMDb(q);
    renderOMDb(res);
  });

  randMovie.addEventListener('click', async () => {
    const seed = ['Edge of Tomorrow','Aurora','Silent Horizon','Midnight Run'];
    const pick = seed[Math.floor(Math.random()*seed.length)];
    movieSearch.value = pick;
    searchMovie.click();
  });

  // small safe-guards: press Enter in search fields
  musicSearch.addEventListener('keydown', (e)=>{ if(e.key==='Enter'){ e.preventDefault(); searchMusic.click(); }});
  movieSearch.addEventListener('keydown', (e)=>{ if(e.key==='Enter'){ e.preventDefault(); searchMovie.click(); }});

  // final: polite message if OMDb key missing
  if(!OMDB_API_KEY || OMDB_API_KEY==='d827173f'){
    console.warn('OMDb key missing. Get one at https://www.omdbapi.com/. Movie search will show an error until you add your key.');
  }
});

musicSearch.addEventListener('input', () => {
  if (musicSearch.value.trim() === '') {
    musicResults.innerHTML = '';
  }
});


movieSearch.addEventListener('input', () => {
  if (movieSearch.value.trim() === '') {
    movieResults.innerHTML = '';
  }
});


const themeToggle = document.getElementById('themeToggle');

// Mode automatique selon le thème du système
if (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches) {
  document.documentElement.classList.add('light');
}

// Toggle manuel
themeToggle.addEventListener('click', () => {
  document.documentElement.classList.toggle('light');
});

