import { createContext, useContext, useMemo, useState } from 'react';

const messages = {
  'pt-BR': {
    local: 'Contra o Bot',
    online2: 'Online 1x1',
    online4: 'Online 2x2',
    ready: 'Estou pronto',
    defaultPlayer: 'Jogador',
    player: 'jogador',
    players: 'jogadores',
    turn: ['Tua vez!'],
    winStatus: ['VOCÊS GANHARAM'],
    loseStatus: ['VOCÊS PERDERAM'],
    victory: ['Vitória'],
    defeat: ['Derrota'],
    rematch: ['Revanche'],
    exit: ['Sair'],
    fold: ['IR AO BARALHO'],
    no: ['NÃO QUERO'],
    newHand: ['NOVA MÃO!'],
    language: 'Idioma',
    preferences: 'Preferências',
    customize: 'Personalizar',
    back: 'Voltar',
  },
  'pt-RS': {
    local: 'Contra o Bagual',
    online2: 'Peleia 1x1',
    online4: 'Peleia em Dupla',
    ready: 'Tô Pronto',
    defaultPlayer: 'Guri',
    player: 'guri',
    players: 'guris',
    turn: ['É tua vez, tchê!', 'É tua vez, capão!', 'Bora, é tua vez!', 'Agora é contigo, tchê!'],
    winStatus: ['GANHAMO!', 'A peleia é nossa!', 'Levámos essa!', 'Tá ganho!'],
    loseStatus: ['PERDEMO!', 'Dessa não deu!', 'A peleia foi deles!', 'Não deu dessa vez!'],
    victory: ['A Peleia Foi Nossa', 'Ganhamo essa!', 'Tá na conta!', 'Essa levamos!'],
    defeat: ['Dessa Não Deu', 'Não deu dessa vez', 'A peleia foi deles', 'Dessa não levamos!'],
    rematch: ['Bora Mair Uma', 'Bora outra peleia!', 'Mais uma, tchê!', 'Vamos de novo!'],
    exit: ['Largar pra baia', 'Dar o fora', 'Largar o jogo', 'Bora sair'],
    fold: ['CORRER!', 'Tô correndo!', 'Bora correr!', 'Tá bom, corro!'],
    no: ['NÃO ERAS!', 'Não quero!', 'Não dou!', 'Deixa pra lá!'],
    newHand: ['NOVA MÃO, TCHÊ!', 'Bora pra nova mão!', 'Nova mão, capão!', 'Mais uma mão!'],
    language: 'Fala',
    preferences: 'Preferências',
    customize: 'Dá um Toque',
    back: 'Voltar',
  },
};

const I18nContext = createContext(null);

const getInitialLocale = () => {
  const saved = localStorage.getItem('truco-locale');
  return saved === 'pt-RS' ? saved : 'pt-BR';
};

export function I18nProvider({ children }) {
  const [locale, setLocaleState] = useState(getInitialLocale);

  const setLocale = (nextLocale) => {
    const locale = nextLocale === 'pt-RS' ? nextLocale : 'pt-BR';
    localStorage.setItem('truco-locale', locale);
    setLocaleState(locale);
  };

  const value = useMemo(() => {
    const dictionary = messages[locale];
    const t = (key, params = {}) => {
      const value = dictionary[key] ?? messages['pt-BR'][key] ?? key;
      return Object.entries(params).reduce((text, [name, replacement]) => text.replaceAll(`{${name}}`, replacement), value);
    };
    const randomT = (key) => {
      const value = dictionary[key] ?? messages['pt-BR'][key] ?? [key];
      return value[Math.floor(Math.random() * value.length)];
    };
    return { locale, setLocale, t, randomT };
  }, [locale]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const context = useContext(I18nContext);
  if (!context) throw new Error('useI18n deve ser usado dentro de I18nProvider');
  return context;
}
