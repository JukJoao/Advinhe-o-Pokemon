"use strict";

const API_URL = "https://pokeapi.co/api/v2/pokemon/";
const MAX_POKEMON_ID = 151;
const BEST_SCORE_KEY = "pokequiz-best-streak";

const elements = {
  correctCount: document.querySelector("#correct-count"),
  streakCount: document.querySelector("#streak-count"),
  bestCount: document.querySelector("#best-count"),
  loading: document.querySelector("#loading"),
  image: document.querySelector("#pokemon-image"),
  imageError: document.querySelector("#image-error"),
  retryButton: document.querySelector("#retry-button"),
  details: document.querySelector("#pokemon-details"),
  number: document.querySelector("#pokemon-number"),
  name: document.querySelector("#pokemon-name"),
  types: document.querySelector("#type-list"),
  form: document.querySelector("#guess-form"),
  input: document.querySelector("#guess-input"),
  suggestions: document.querySelector("#pokemon-suggestions"),
  suggestionStatus: document.querySelector("#suggestion-status"),
  guessButton: document.querySelector("#guess-button"),
  feedback: document.querySelector("#feedback"),
  hintButton: document.querySelector("#hint-button"),
  hintRemaining: document.querySelector("#hint-remaining"),
  hintText: document.querySelector("#hint-text"),
  skipButton: document.querySelector("#skip-button"),
  nextButton: document.querySelector("#next-button"),
  question: document.querySelector("#question")
};
const pokemonSugestoes = [];

const typeNames = {
  normal: "Normal", fire: "Fogo", water: "Água", electric: "Elétrico",
  grass: "Planta", ice: "Gelo", fighting: "Lutador", poison: "Veneno",
  ground: "Terrestre", flying: "Voador", psychic: "Psíquico", bug: "Inseto",
  rock: "Pedra", ghost: "Fantasma", dragon: "Dragão", dark: "Sombrio",
  steel: "Aço", fairy: "Fada"
};

let pokemonAtual = null;
let idsSorteados = new Set();
let acertos = 0;
let sequencia = 0;
let recorde = carregarRecorde();
let dicasUsadas = 0;
let rodadaRevelada = false;
let sugestoesVisiveis = [];
let indiceSugestaoAtiva = -1;

function carregarRecorde() {
  try {
    const salvo = Number.parseInt(localStorage.getItem(BEST_SCORE_KEY) || "0", 10);
    return Number.isFinite(salvo) && salvo >= 0 ? salvo : 0;
  } catch (error) {
    console.warn("Não foi possível ler o recorde salvo.", error);
    return 0;
  }
}

function salvarRecorde() {
  try {
    localStorage.setItem(BEST_SCORE_KEY, String(recorde));
  } catch (error) {
    console.warn("Não foi possível salvar o recorde neste navegador.", error);
    elements.feedback.textContent = "Seu navegador não permitiu salvar o recorde.";
    elements.feedback.className = "feedback";
  }
}

function atualizarPlacar() {
  elements.correctCount.textContent = String(acertos);
  elements.streakCount.textContent = String(sequencia);
  elements.bestCount.textContent = String(recorde);
}

function fecharSugestoes() {
  elements.suggestions.hidden = true;
  elements.input.setAttribute("aria-expanded", "false");
  elements.input.removeAttribute("aria-activedescendant");
  indiceSugestaoAtiva = -1;
}

function selecionarSugestao(pokemon) {
  elements.input.value = pokemon.name;
  fecharSugestoes();
  elements.input.focus();
}

function atualizarSugestoes() {
  const consulta = normalizarNome(elements.input.value);
  if (!consulta) {
    fecharSugestoes();
    return;
  }

  sugestoesVisiveis = pokemonSugestoes
    .filter(pokemon => normalizarNome(pokemon.name).startsWith(consulta))
    .slice(0, 7);
  indiceSugestaoAtiva = -1;

  if (!sugestoesVisiveis.length) {
    fecharSugestoes();
    return;
  }

  elements.suggestions.replaceChildren(...sugestoesVisiveis.map((pokemon, index) => {
    const option = document.createElement("button");
    option.type = "button";
    option.className = "suggestion-option";
    option.id = `pokemon-suggestion-${pokemon.id}`;
    option.setAttribute("role", "option");
    option.setAttribute("aria-selected", "false");
    option.dataset.pokemonId = String(pokemon.id);

    const number = document.createElement("span");
    number.className = "suggestion-number";
    number.textContent = `#${String(pokemon.id).padStart(3, "0")}`;

    const name = document.createElement("span");
    name.className = "suggestion-name";
    name.textContent = formatarNome(pokemon.name);

    const arrow = document.createElement("span");
    arrow.className = "suggestion-arrow";
    arrow.setAttribute("aria-hidden", "true");
    arrow.textContent = "↵";
    option.append(number, name, arrow);
    option.addEventListener("pointerdown", event => event.preventDefault());
    option.addEventListener("click", () => selecionarSugestao(pokemon));
    return option;
  }));
  elements.suggestions.hidden = false;
  elements.input.setAttribute("aria-expanded", "true");
}

function ativarSugestao(indice) {
  if (!sugestoesVisiveis.length) return;
  indiceSugestaoAtiva = (indice + sugestoesVisiveis.length) % sugestoesVisiveis.length;
  const opcoes = elements.suggestions.querySelectorAll(".suggestion-option");
  opcoes.forEach((opcao, index) => {
    const ativa = index === indiceSugestaoAtiva;
    opcao.classList.toggle("active", ativa);
    opcao.setAttribute("aria-selected", String(ativa));
  });
  elements.input.setAttribute("aria-activedescendant", opcoes[indiceSugestaoAtiva].id);
}

async function carregarSugestoes() {
  try {
    const resposta = await fetch(`${API_URL}?limit=${MAX_POKEMON_ID}`);
    if (!resposta.ok) throw new Error(`A PokéAPI respondeu com status ${resposta.status}.`);
    const dados = await resposta.json();
    if (!Array.isArray(dados.results)) throw new Error("A resposta da PokéAPI não contém a lista de Pokémon.");

    pokemonSugestoes.push(...dados.results.map(({ name, url }) => ({
      name,
      id: Number(url.match(/\/(\d+)\/?$/)?.[1])
    })).filter(pokemon => Number.isInteger(pokemon.id)));
    elements.suggestionStatus.hidden = true;
  } catch (error) {
    console.error("Erro ao carregar sugestões de nomes:", error);
    elements.suggestionStatus.textContent = "Sugestões indisponíveis; você ainda pode digitar o nome.";
    elements.suggestionStatus.hidden = false;
  }
}

function sortearId() {
  if (idsSorteados.size >= MAX_POKEMON_ID) {
    idsSorteados.clear();
    if (pokemonAtual) idsSorteados.add(pokemonAtual.id);
  }

  let id;
  do {
    id = Math.floor(Math.random() * MAX_POKEMON_ID) + 1;
  } while (idsSorteados.has(id));

  idsSorteados.add(id);
  return id;
}

function prepararRodada() {
  pokemonAtual = null;
  dicasUsadas = 0;
  rodadaRevelada = false;
  elements.image.hidden = true;
  elements.image.classList.remove("revealed");
  elements.imageError.hidden = true;
  elements.loading.hidden = false;
  elements.details.hidden = true;
  elements.input.value = "";
  elements.input.disabled = true;
  elements.input.classList.remove("correct", "incorrect");
  elements.guessButton.disabled = true;
  elements.hintButton.disabled = true;
  elements.skipButton.disabled = true;
  elements.hintRemaining.textContent = "2";
  elements.hintText.textContent = "";
  elements.nextButton.hidden = true;
  elements.feedback.textContent = "";
  elements.feedback.className = "feedback";
  elements.question.textContent = "Qual é o seu palpite?";
}

async function sortearPokemon() {
  prepararRodada();
  const id = sortearId();

  try {
    const resposta = await fetch(`${API_URL}${id}`);
    if (!resposta.ok) throw new Error(`A PokéAPI respondeu com status ${resposta.status}.`);
    const pokemon = await resposta.json();
    const artwork = pokemon.sprites?.other?.["official-artwork"]?.front_default;
    if (!artwork) throw new Error("A resposta da PokéAPI não contém a arte oficial.");

    pokemonAtual = pokemon;
    elements.image.src = artwork;
    elements.image.alt = "Silhueta de um Pokémon";
    elements.image.hidden = false;
    elements.loading.hidden = true;
    elements.input.disabled = false;
    elements.guessButton.disabled = false;
    elements.hintButton.disabled = false;
    elements.skipButton.disabled = false;
    elements.input.focus();
  } catch (error) {
    console.error("Erro ao carregar Pokémon:", error);
    elements.loading.hidden = true;
    elements.imageError.hidden = false;
  }
}

function normalizarNome(nome) {
  return nome.toLocaleLowerCase("pt-BR").trim().replace(/[\s-]+/g, "");
}

function verificarResposta(event) {
  event.preventDefault();
  if (!pokemonAtual || rodadaRevelada) return;

  const palpite = normalizarNome(elements.input.value);
  if (!palpite) {
    elements.feedback.textContent = "Digite um palpite antes de chutar.";
    elements.feedback.className = "feedback";
    elements.input.focus();
    return;
  }

  const nomeCorreto = normalizarNome(pokemonAtual.name);
  const nidoranGenerico = palpite === "nidoran" && (pokemonAtual.id === 29 || pokemonAtual.id === 32);
  if (palpite === nomeCorreto || nidoranGenerico) {
    acertos += 1;
    sequencia += 1;
    if (sequencia > recorde) {
      recorde = sequencia;
      salvarRecorde();
    }
    atualizarPlacar();
    elements.feedback.textContent = `Isso mesmo! É ${formatarNome(pokemonAtual.name)}!`;
    elements.feedback.className = "feedback success";
    elements.input.classList.add("correct");
    revelarPokemon();
    return;
  }

  sequencia = 0;
  atualizarPlacar();
  elements.feedback.textContent = "Ainda não! Tente outro nome.";
  elements.feedback.className = "feedback error";
  elements.input.classList.remove("incorrect");
  void elements.input.offsetWidth;
  elements.input.classList.add("incorrect", "shake");
  elements.input.addEventListener("animationend", () => {
    elements.input.classList.remove("shake");
  }, { once: true });
  elements.input.select();
}

function formatarNome(nome) {
  const nomesEspeciais = {
    "mr-mime": "Mr. Mime",
    "mr-rime": "Mr. Rime",
    "mime-jr": "Mime Jr.",
    "farfetchd": "Farfetch'd",
    "nidoran-f": "Nidoran♀",
    "nidoran-m": "Nidoran♂"
  };
  return nomesEspeciais[nome] || nome.split("-").map(parte => parte.charAt(0).toUpperCase() + parte.slice(1)).join(" ");
}

function revelarPokemon() {
  if (rodadaRevelada || !pokemonAtual) return;
  rodadaRevelada = true;
  elements.image.classList.add("revealed");
  elements.name.textContent = formatarNome(pokemonAtual.name);
  elements.number.textContent = `Nº ${String(pokemonAtual.id).padStart(3, "0")} · POKÉDEX`;
  elements.types.replaceChildren(...pokemonAtual.types.map(({ type }) => {
    const badge = document.createElement("span");
    badge.className = "type-badge";
    badge.textContent = typeNames[type.name] || type.name;
    return badge;
  }));
  elements.details.hidden = false;
  elements.input.disabled = true;
  elements.guessButton.disabled = true;
  elements.hintButton.disabled = true;
  elements.skipButton.disabled = true;
  elements.nextButton.hidden = false;
  elements.question.textContent = "Pokémon revelado!";
}

function pularPokemon() {
  if (!pokemonAtual || rodadaRevelada) return;
  sequencia = 0;
  atualizarPlacar();
  elements.feedback.textContent = `Era ${formatarNome(pokemonAtual.name)}!`;
  elements.feedback.className = "feedback";
  revelarPokemon();
}

function pedirDica() {
  if (!pokemonAtual || rodadaRevelada || dicasUsadas >= 2) return;
  dicasUsadas += 1;
  elements.hintRemaining.textContent = String(2 - dicasUsadas);

  if (dicasUsadas === 1) {
    const tipos = pokemonAtual.types.map(({ type }) => typeNames[type.name] || type.name).join(" / ");
    elements.hintText.textContent = `Tipo${pokemonAtual.types.length > 1 ? "s" : ""}: ${tipos}`;
  } else {
    const nome = formatarNome(pokemonAtual.name);
    const letras = Array.from(nome.replace(/[^a-zA-ZÀ-ÿ]/g, ""));
    elements.hintText.textContent = `Começa com "${letras[0].toLocaleUpperCase("pt-BR")}" e tem ${letras.length} letras.`;
  }

  if (dicasUsadas === 2) elements.hintButton.disabled = true;
}

elements.form.addEventListener("submit", verificarResposta);
elements.input.addEventListener("input", atualizarSugestoes);
elements.input.addEventListener("keydown", event => {
  if (event.key === "ArrowDown" && !elements.suggestions.hidden) {
    event.preventDefault();
    ativarSugestao(indiceSugestaoAtiva + 1);
  } else if (event.key === "ArrowUp" && !elements.suggestions.hidden) {
    event.preventDefault();
    ativarSugestao(indiceSugestaoAtiva < 0 ? sugestoesVisiveis.length - 1 : indiceSugestaoAtiva - 1);
  } else if (event.key === "Escape" && !elements.suggestions.hidden) {
    event.preventDefault();
    fecharSugestoes();
  } else if (event.key === "Enter" && !elements.suggestions.hidden) {
    if (sugestoesVisiveis.length === 1) {
      event.preventDefault();
      selecionarSugestao(sugestoesVisiveis[0]);
      elements.form.requestSubmit();
    } else if (sugestoesVisiveis.length > 1) {
      event.preventDefault();
      selecionarSugestao(sugestoesVisiveis[indiceSugestaoAtiva < 0 ? 0 : indiceSugestaoAtiva]);
    }
  }
});
elements.input.addEventListener("blur", () => {
  window.setTimeout(fecharSugestoes, 120);
});
elements.hintButton.addEventListener("click", pedirDica);
elements.skipButton.addEventListener("click", pularPokemon);
elements.nextButton.addEventListener("click", sortearPokemon);
elements.retryButton.addEventListener("click", sortearPokemon);

atualizarPlacar();
carregarSugestoes();
sortearPokemon();
