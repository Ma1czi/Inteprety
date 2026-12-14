import { StatusCodes } from 'http-status-codes';
import sanitizeHtml from 'sanitize-html';
import { ProblemError } from '../utils/errors.js';

// Only simple formatting tags are allowed, without any attributes
// (removes e.g. <script>, links, images and onclick="...").
const SANITIZE_OPTIONS = {
  allowedTags: ['h2', 'h3', 'p', 'ul', 'ol', 'li', 'strong', 'em', 'br'],
  allowedAttributes: {},
};

const SYSTEM_PROMPT = `Jesteś copywriterem sklepu internetowego specjalizującym się w SEO.
Na podstawie danych produktu napisz po polsku opis produktu zoptymalizowany pod kątem wyszukiwarek.
Wymagania:
- opis w HTML, wyłącznie z tagami: h2, h3, p, ul, ol, li, strong, em, br; bez atrybutów;
- 120-300 słów, naturalnie użyte słowa kluczowe wynikające z nazwy i kategorii;
- nie wymyślaj parametrów technicznych, których nie ma w danych produktu.
Odpowiedz WYŁĄCZNIE obiektem JSON w formacie: {"html": "<opis w HTML>"}`;

function invalidResponse(reason) {
  return new ProblemError(StatusCodes.BAD_GATEWAY, `Model językowy zwrócił niepoprawną odpowiedź: ${reason}`);
}

export class SeoDescriptionService {
  constructor(productService, llmClient) {
    this.productService = productService;
    this.llmClient = llmClient;
  }

  /**
   * Generates an SEO description proposal. It is NOT saved in the database;
   * the client can save it with PATCH /products/:id.
   */
  async generate(rawId) {
    const product = this.productService.getProductById(rawId);

    // Product data sent to the model comes from the database.
    const productData = {
      nazwa: product.name,
      kategoria: product.categoryName,
      obecnyOpis: product.description,
      cena: product.unitPrice,
      wagaKg: product.unitWeight,
    };

    const answer = await this.llmClient.complete({
      system: SYSTEM_PROMPT,
      user: `Dane produktu: ${JSON.stringify(productData)}`,
    });

    return { productId: product.id, seoDescription: this.parseAndSanitize(answer) };
  }

  /** Checks that the answer is JSON with an "html" field and cleans the HTML. */
  parseAndSanitize(answer) {
    let parsed;
    try {
      parsed = JSON.parse(answer);
    } catch {
      throw invalidResponse('odpowiedź nie jest poprawnym JSON.');
    }
    if (typeof parsed?.html !== 'string') {
      throw invalidResponse("brak pola 'html'.");
    }

    const html = sanitizeHtml(parsed.html, SANITIZE_OPTIONS).trim();
    if (!/<(p|h2|h3|ul|ol)>/.test(html)) {
      throw invalidResponse('opis nie zawiera treści HTML.');
    }
    return html;
  }
}
