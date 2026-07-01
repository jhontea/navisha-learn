const rehypeSanitize = require("rehype-sanitize");
const { defaultSchema } = rehypeSanitize;

const schema = {
  ...defaultSchema,
  clobberPrefix: "",
  attributes: {
    ...defaultSchema.attributes,
    h1: [...(defaultSchema.attributes?.h1 ?? []), "id"],
    h2: [...(defaultSchema.attributes?.h2 ?? []), "id"],
    h3: [...(defaultSchema.attributes?.h3 ?? []), "id"],
  },
};

const { rehype } = require("rehype");
rehype()
  .use(rehypeSanitize.default ?? rehypeSanitize, schema)
  .process("<h1 id=\"introduction\">Intro</h1><h2 id=\"what-is-this\">What</h2><h3 id=\"details\">Details</h3>")
  .then(r => console.log(String(r)));
