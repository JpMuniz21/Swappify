// Catálogo de serviços do Swappify. Usado em dois lugares:
// - ServiceSelectModal: escolher os serviços do perfil (o perfil guarda o "id")
// - Feed: categoria da publicação e filtro "O que você precisa?" (o post guarda o "titulo")
export const CATALOGO_SERVICOS = [
  {
    id: 'design-grafico',
    titulo: 'Design Gráfico',
    descricao: 'Criação de logos, posts e identidade visual para redes sociais.',
    iconeTipo: 'design',
  },
  {
    id: 'edicao-video',
    titulo: 'Edição de Vídeo',
    descricao: 'Edição de vídeos com cortes, legendas e efeitos para redes e internet.',
    iconeTipo: 'video',
  },
  {
    id: 'educacao-aulas',
    titulo: 'Educação & Aulas',
    descricao: 'Reforço escolar, preparação para provas e aprendizado do básico ao avançado.',
    iconeTipo: 'aulas',
  },
  {
    id: 'criacao-sites',
    titulo: 'Criação de Sites',
    descricao: 'Criação de sites, landing pages e aplicações web.',
    iconeTipo: 'sites',
  },
  {
    id: 'marketing-conteudo',
    titulo: 'Marketing & Conteúdo',
    descricao: 'Gestão de redes sociais e criação de conteúdo para internet.',
    iconeTipo: 'marketing',
  },
  {
    id: 'personal-fitness',
    titulo: 'Personal Fitness',
    descricao: 'Treinos personalizados e acompanhamento para saúde e bem-estar.',
    iconeTipo: 'fitness',
  },
  {
    id: 'servicos-gerais',
    titulo: 'Serviços Gerais',
    descricao: 'Manutenção, montagem de móveis, pequenos reparos e limpeza de locais.',
    iconeTipo: 'gerais',
  },
  {
    id: 'produtos-saude-pets',
    titulo: 'Cuidados com Pets', // id antigo mantido: é o código já salvo nos serviços
    descricao: 'Cuidados com pets, passeios, adestramento e apoio diário.',
    iconeTipo: 'pets',
  },
  {
    id: 'fotografia',
    titulo: 'Fotografia',
    descricao: 'Ensaios, cobertura de eventos e fotos de produtos.',
    iconeTipo: 'fotografia',
  },
  {
    id: 'musica',
    titulo: 'Música',
    descricao: 'Aulas de instrumento, canto e produção musical.',
    iconeTipo: 'musica',
  },
  {
    id: 'idiomas',
    titulo: 'Idiomas',
    descricao: 'Aulas e conversação em inglês, espanhol e outros idiomas.',
    iconeTipo: 'idiomas',
  },
  {
    id: 'beleza-estetica',
    titulo: 'Beleza & Estética',
    descricao: 'Cabelo, maquiagem, unhas e design de sobrancelhas.',
    iconeTipo: 'beleza',
  },
  {
    id: 'culinaria',
    titulo: 'Culinária',
    descricao: 'Aulas de cozinha, confeitaria e preparo de refeições.',
    iconeTipo: 'culinaria',
  },
  {
    id: 'suporte-informatica',
    titulo: 'Suporte em Informática',
    descricao: 'Formatação, instalação de programas e ajuda com computador e celular.',
    iconeTipo: 'informatica',
  },
  {
    id: 'artesanato-costura',
    titulo: 'Artesanato & Costura',
    descricao: 'Ajustes de roupas, crochê e peças feitas à mão.',
    iconeTipo: 'artesanato',
  },
  {
    id: 'textos-revisao',
    titulo: 'Textos & Revisão',
    descricao: 'Revisão, redação, formatação de trabalhos e tradução.',
    iconeTipo: 'textos',
  },
  {
    id: 'explorar-servicos',
    titulo: 'Explorar serviços',
    descricao: 'Veja mais categorias disponíveis.',
    iconeTipo: 'explorar',
    acaoEspecial: 'explorar',
  },
  {
    id: 'criar-personalizado',
    titulo: 'Criar serviço personalizado',
    descricao: 'Crie um serviço que não está listado e personalize seu perfil.',
    iconeTipo: 'personalizado',
    acaoEspecial: 'personalizado',
  },
];

// nomes das categorias de verdade (sem os itens de ação "Explorar" e "Criar personalizado")
export const CATEGORIAS_SERVICO = CATALOGO_SERVICOS
  .filter((servico) => !servico.acaoEspecial)
  .map((servico) => servico.titulo);
