export const normalizeOptions = values => {
  const entries = Array.isArray(values) ? values : values == null ? [] : [values];
  const commaParts = entries.flatMap(value => typeof value === 'string' ? value.split(/[\n,]+/) : []);
  const options = commaParts.map(value => value.trim()).filter(Boolean);
  return options.length === 1 ? options[0].split(/\s+/).filter(Boolean) : [...new Set(options)];
};
