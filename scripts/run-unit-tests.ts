import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, resolve } from 'node:path';
import { strict as assert } from 'node:assert';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { parsePresenceValue, presenceFirstName } from '../src/lib/vividbooksPresence.ts';
import { followupTrackKeys, recordingTrackFor } from '../src/supabase/functions/server/webinarRecordingTrack.ts';
import { attendeesCountLabel, isWebinarDay, liveStreamUrlOf, resolveLiveDelivery } from '../src/utils/webinarLiveDelivery.ts';
import { lecturerLabel, lecturerNames } from '../src/utils/lecturerLabel.ts';
import {
  appEntryTargetUrl,
  forgetAppEntryChoice,
  parseAppEntryChoice,
  readAppEntryChoice,
  rememberAppEntryChoice,
} from '../src/lib/appEntryChoice.ts';

import {
  estimateTeachersFromPupils, isDirectorPosition, milestoneTargetForTeachers, normalizeStaffroomCode, recountStaffroom, resolveAccessLevel, schoolDomainFromEmail, schoolStatusFrom, staffroomCodeFromRandom, teacherTypeFromAnswers, domainFromWebOrEmail, directorTrustedByDomain, maskEmail,
} from '../src/supabase/functions/server/dvpp/milestones.ts';
import { parseChapters, formatTime, currentChapterIndex, pickNewVideos, digestSubject, dedupeVideosByName } from '../src/supabase/functions/server/dvpp/content.ts';
import { TV_SERIES, isDvppTvHost, resolveTvSeries, staffroomTargetFor } from '../src/components/dvpp/dvpptvSeries.ts';
import { isProtectedContentWrite } from '../src/supabase/functions/server/contentWriteGuard.ts';
import { needsAdminApiAuth, tokenMatchesAnySecret } from '../src/supabase/functions/server/adminApiGuard.ts';
import { computeOrderTrackingToken, verifyOrderTrackingToken } from '../supabase/functions/_shared/order-tracking-token.ts';
import { matchDvppVideoForWebinar } from '../supabase/functions/_shared/dvpp-video-match.ts';
import { BASE_COMPANY_MAX_LENGTH, trimCompanyNameForBase } from '../supabase/functions/_shared/base-company-name.ts';
import {
  checkCzechPhone,
  czechPhoneKind,
  extractCzechPhone,
  PHONE_CZ_HINT,
  PHONE_CZ_MOBILE_HINT,
  PHONE_CZ_NOT_EXISTING_HINT,
} from '../supabase/functions/_shared/phone-cz.ts';
import { checkFullName, FULL_NAME_HINT, FULL_NAME_INSTITUTION_HINT } from '../supabase/functions/_shared/person-name.ts';
import { prepareBasecomContact } from '../supabase/functions/_shared/basecom-contact-check.ts';
import {
  buildExistingBaseOrderLookupParams,
  findExistingBaseOrderId,
} from '../supabase/functions/_shared/basecom-find-existing-order.ts';
import {
  deliveryInfoFromOrderRow,
  hasSeparateDeliveryAddress,
  orderDeliveryColumnsFromShipping,
} from '../supabase/functions/_shared/checkout-delivery-address.ts';
import {
  enrichCzechAddressParts,
  geocodeFreeFormAddressViaGoogle,
  geocodeFreeFormAddressViaNominatim,
  looksLikeRegionName,
  parseFreeFormAddress,
  preferStreetWithHouseNumber,
  streetHasHouseNumber,
} from '../supabase/functions/_shared/czech-address-enrichment.ts';
import { orgAddressLine, personPostalLine } from '../supabase/functions/_shared/pipedrive-address.ts';
import {
  distributorContactPersonName,
  looksLikeLegalEntityName,
} from '../supabase/functions/_shared/pipedrive-distributor-person.ts';
import {
  buildPipedrivePersonSubjectFieldPayload,
  mapTrialSubjectsToPipedriveOptionIds,
  sortSubjectOptionIdsOtherLast,
} from '../supabase/functions/_shared/pipedrive-person-subject.ts';
import {
  buildTrialSubjectFields,
  formatTrialSelectionCodes,
  trialSubjectQuestionForPosition,
  trialSubjectSelectionError,
} from '../src/utils/trialSubjectOptions.ts';
import {
  buildTrialActivityNoteText,
  buildTrialDealNoteHtml,
  buildTrialDealNoteText,
  TRIAL_PIPEDRIVE_LABEL_NAME,
} from '../supabase/functions/_shared/trial-pipedrive-note.ts';
import {
  mapSchoolInquiryToPipedriveOrderItems,
  parseSchoolBundleLineQuantity,
  schoolInquiryPickupPointName,
  schoolInquiryShippingMethod,
  schoolInquiryShippingPriceHaler,
} from '../supabase/functions/_shared/school-inquiry-pipedrive-items.ts';
import {
  allocateSubjectBundleQuantities,
  buildBundleOrderCartLines,
  bundleVariantCombos,
  readBundleOrderFromCart,
  subjectBundleQtySummary,
  subjectBundleSelectionPaidListSumHaler,
  summarizeBundleOrder,
  type ProductBundleRecord,
} from '../src/utils/bundlePricing.ts';
import {
  bundleInstanceBase,
  bundlesUntilNextFree,
  distributeFreeBundles,
  freeBundleCount,
  normalizeBundleChoiceGroups,
} from '../supabase/functions/_shared/bundle-choices.ts';
import { validateCheckoutPricing, type CheckoutItemInput } from '../supabase/functions/_shared/checkout-pricing.ts';
import {
  computeEffectiveStockQuantity,
  extractVariantStockMaps,
  listProductVariants,
  parseSellableWarehouseQuantity,
  resolveStockLookupSku,
} from '../supabase/functions/_shared/stock-quantity.ts';
import {
  buildFulfilmentRequestHeaders,
  parseFulfilmentStock,
  parseStockQuantityValue,
  parseUnitsPerPackValue,
  readFulfilmentStockConfig,
} from '../supabase/functions/_shared/fulfilment-stock.ts';
import {
  buildFulfilmentCzHeaders,
  buildFulfilmentCzPageUrl,
  parseFulfilmentCzWarehouseVariants,
  readFulfilmentCzConfig,
} from '../supabase/functions/_shared/fulfilment-cz-stock.ts';
import { sanitizeMerchVariantSkus } from '../src/utils/stockSku.ts';
import {
  classifyOutlineLabel,
  compileOutlineToHtml,
  parseOutlineText,
} from '../src/supabase/functions/server/emailOutline.ts';
// @ts-expect-error — MCP server je čisté ESM bez typů (spouští ho Cursor přes `node`).
import {
  buildRequestUrl,
  createRequestHandler,
  createTools,
  matchesFieldQuery,
  parseEnvFile,
  readApiToken,
  resolveApiPath,
  truncateForResponse,
} from './mcp/pipedrive-mcp-server.mjs';
// @ts-expect-error — instalátor MCP configu je čisté ESM bez typů.
import {
  buildInstallLink,
  installGlobalMcp,
  interpolateWorkspaceFolder,
  mergeMcpServers,
} from './mcp/install-cursor-mcp.mjs';
import { saveWebinarSurveyPartialAnswer } from '../src/utils/webinarSurveyPartialSave.ts';
import {
  accessValidUntilFromGraduation,
  graduationMonthToDate,
  matchUniversityEmail,
  STUDENT_PROGRAM_FACULTIES,
  STUDENT_PROGRAM_PEDF_COUNT,
} from '../supabase/functions/_shared/student-program-faculties.ts';
import { resolveWebflowLegacyRedirect } from '../src/config/webflowLegacyRedirects.ts';
import {
  addMonthsIsoDay,
  interpretStudentAccess,
  renewalStartsOn,
  studentAccessRequest,
  teacherCodeEmailBlock,
} from '../src/supabase/functions/server/studentProgramAccess.ts';
import { buildDailyFacultyTable, buildStudentMeasurement, normalizeSubject } from '../src/supabase/functions/server/studentProgramMeasurement.ts';

type UnitTest = {
  name: string;
  fn: () => Promise<void> | void;
};

const tests: UnitTest[] = [];

function registerTest(name: string, fn: UnitTest['fn']) {
  tests.push({ name, fn });
}

async function run() {
  let passed = 0;
  let failed = 0;

  for (const { name, fn } of tests) {
    try {
      await fn();
      passed += 1;
      // eslint-disable-next-line no-console
      console.log(`✅ ${name}`);
    } catch (error) {
      failed += 1;
      console.error(`❌ ${name}`);
      console.error(error);
    }
  }

  // eslint-disable-next-line no-console
  console.log(`\nTests: ${passed} passed, ${failed} failed`);

  if (failed > 0) {
    process.exitCode = 1;
  }
}

registerTest('režim přesměrování pustí diváka na YouTube, jen když je kam', () => {
  const yt = 'https://www.youtube.com/watch?v=yeh86gzG_zo';

  assert.deepEqual(
    resolveLiveDelivery({ liveDeliveryMode: 'youtube_redirect', youtubeUrl: yt }),
    { kind: 'youtube_redirect', streamUrl: yt },
  );

  /** Bez odkazu nemá kam přesměrovat → běžná live stránka s čekárnou na stream. */
  assert.deepEqual(
    resolveLiveDelivery({ liveDeliveryMode: 'youtube_redirect', youtubeUrl: '' }),
    { kind: 'live_stream' },
  );
  assert.deepEqual(
    resolveLiveDelivery({ liveDeliveryMode: 'youtube_redirect', youtubeUrl: '   ' }),
    { kind: 'live_stream' },
  );

  /** Cizí schéma diváka nikam neposílá. */
  assert.deepEqual(
    resolveLiveDelivery({ liveDeliveryMode: 'youtube_redirect', youtubeUrl: 'javascript:alert(1)' }),
    { kind: 'live_stream' },
  );

  /** Ostatní režimy zůstávají beze změny. */
  assert.deepEqual(resolveLiveDelivery({ liveDeliveryMode: 'google_meet', youtubeUrl: yt }), { kind: 'google_meet' });
  assert.deepEqual(resolveLiveDelivery({ liveDeliveryMode: 'live_stream', youtubeUrl: yt }), { kind: 'live_stream' });
  assert.deepEqual(resolveLiveDelivery({ youtubeUrl: yt }), { kind: 'live_stream' }, 'bez nastavení platí dosavadní chování');

  /** Počet přihlášených na mezistránce musí být česky správně. */
  assert.equal(attendeesCountLabel(1), '1 účastník');
  assert.equal(attendeesCountLabel(3), '3 účastníci');
  assert.equal(attendeesCountLabel(5), '5 účastníků');
  assert.equal(attendeesCountLabel(124), '124 účastníků');
  assert.equal(attendeesCountLabel(0), '0 účastníků');

  /** Den konání = kalendářní den, ne „hodina před“. */
  const w = { day: 3, monthNum: 9, year: 2026 };
  assert.equal(isWebinarDay(w, new Date(2026, 8, 3, 8, 0).getTime()), true, 'ráno v den konání');
  assert.equal(isWebinarDay(w, new Date(2026, 8, 3, 23, 59).getTime()), true, 'večer v den konání');
  assert.equal(isWebinarDay(w, new Date(2026, 8, 2, 23, 59).getTime()), false, 'den před');
  assert.equal(isWebinarDay(w, new Date(2026, 8, 4, 0, 1).getTime()), false, 'den po');

  /** Živý odkaz má přednost před záznamem — po webináři se sem doplňuje recordingUrl. */
  assert.equal(liveStreamUrlOf({ liveUrl: yt, recordingUrl: 'https://youtu.be/aaaaaaaaaaa' }), yt);
  assert.equal(liveStreamUrlOf({ recordingUrl: 'https://youtu.be/aaaaaaaaaaa' }), 'https://youtu.be/aaaaaaaaaaa');
});

registerTest('computeOrderTrackingToken is deterministic', async () => {
  const secret = 'test-secret';
  const orderId = 'order-123';

  const first = await computeOrderTrackingToken(orderId, secret);
  const second = await computeOrderTrackingToken(orderId, secret);

  assert.equal(first, second);
  assert.match(first, /^[0-9a-f]{32}$/);
});

registerTest('isProtectedContentWrite guards content writes and leaves reads open', () => {
  const guarded: [string, string][] = [
    ['POST', '/make-server-93a20b6f/admin/webinare'],
    ['PUT', '/make-server-93a20b6f/admin/webinare/123'],
    ['DELETE', '/admin/blog/abc'],
    ['POST', '/make-server-93a20b6f/admin/blog/publish-all'],
    ['PATCH', '/make-server-93a20b6f/admin/hero-slidy/reorder'],
    ['PUT', '/make-server-93a20b6f/admin/fixed-pages/x'],
    ['DELETE', '/make-server-93a20b6f/admin/predmety/x'],
    ['POST', '/make-server-93a20b6f/admin/notifikace'],
    ['POST', '/make-server-93a20b6f/admin/novinky'],
    ['POST', '/make-server-93a20b6f/admin/seed/webinare'],
    ['POST', '/make-server-93a20b6f/products'],
    ['PUT', '/make-server-93a20b6f/products/p1'],
    ['DELETE', '/make-server-93a20b6f/images/foo.png'],
    ['POST', '/make-server-93a20b6f/clear-products'],
    ['post', '/functions/v1/make-server-93a20b6f/admin/tabs/'],
    ['DELETE', '/make-server-93a20b6f/admin/product-bundles/b1'],
  ];
  for (const [m, p] of guarded) assert.equal(isProtectedContentWrite(m, p), true, `${m} ${p}`);
  const open: [string, string][] = [
    ['GET', '/make-server-93a20b6f/admin/webinare'],
    ['GET', '/make-server-93a20b6f/products'],
    ['OPTIONS', '/make-server-93a20b6f/admin/blog'],
    ['POST', '/make-server-93a20b6f/public/products'],
    ['POST', '/make-server-93a20b6f/admin/webinare-registrace'],
    ['POST', '/make-server-93a20b6f/products-sync'],
    ['POST', '/make-server-93a20b6f/upload-image'],
    ['POST', '/make-server-93a20b6f/admin/sync-product-prices'],
  ];
  for (const [m, p] of open) assert.equal(isProtectedContentWrite(m, p), false, `${m} ${p}`);
});

registerTest('needsAdminApiAuth: celé /admin/* chráněné, veřejné čtení obsahu ne', () => {
  const guarded: [string, string][] = [
    ['GET', '/make-server-93a20b6f/admin/marketing/contacts'],
    ['GET', '/functions/v1/make-server-93a20b6f/admin/marketing/contacts'],
    ['GET', '/make-server-93a20b6f/admin/registrace'],
    ['GET', '/make-server-93a20b6f/admin/registrace/'],
    ['GET', '/make-server-93a20b6f//admin/registrace'],
    ['GET', '/make-server-93a20b6f/ADMIN/registrace'],
    ['GET', '/make-server-93a20b6f/admin%2Fregistrace'],
    ['GET', '/make-server-93a20b6f/admin/email-drafts'],
    ['GET', '/make-server-93a20b6f/admin/email-drafts/abc'],
    ['POST', '/make-server-93a20b6f/admin/mailing/campaigns/1/send'],
    ['POST', '/make-server-93a20b6f/admin/mailing/subscribers/import'],
    ['GET', '/make-server-93a20b6f/admin/mailing/tags'],
    ['GET', '/make-server-93a20b6f/admin/schools'],
    ['GET', '/make-server-93a20b6f/admin/calendar/events'],
    ['GET', '/make-server-93a20b6f/admin/rag-status'],
    ['GET', '/make-server-93a20b6f/admin/webinar-survey/x'],
    ['GET', '/make-server-93a20b6f/admin/blogx'],
    ['POST', '/make-server-93a20b6f/admin/blog'],
    ['DELETE', '/make-server-93a20b6f/admin/webinare/x'],
    ['GET', '/admin/marketing-chats'],
  ];
  for (const [m, p] of guarded) assert.equal(needsAdminApiAuth(m, p), true, `${m} ${p}`);
  const open: [string, string][] = [
    ['OPTIONS', '/make-server-93a20b6f/admin/marketing/contacts'],
    ['GET', '/make-server-93a20b6f/admin/blog'],
    ['GET', '/make-server-93a20b6f/admin/novinky'],
    ['GET', '/functions/v1/make-server-93a20b6f/admin/webinare/'],
    ['HEAD', '/make-server-93a20b6f/admin/hero-slidy'],
    ['GET', '/make-server-93a20b6f/admin/product-bundles'],
    ['GET', '/make-server-93a20b6f/products'],
    ['POST', '/make-server-93a20b6f/webinar-registrace'],
    ['GET', '/make-server-93a20b6f/administrace'],
  ];
  for (const [m, p] of open) assert.equal(needsAdminApiAuth(m, p), false, `${m} ${p}`);
});

registerTest('tokenMatchesAnySecret ignoruje prázdná a krátká tajemství', () => {
  const sec = 'x'.repeat(40);
  assert.equal(tokenMatchesAnySecret(sec, [undefined, sec]), true);
  assert.equal(tokenMatchesAnySecret(` ${sec} `, [sec]), true);
  assert.equal(tokenMatchesAnySecret('', ['']), false);
  assert.equal(tokenMatchesAnySecret('', [undefined]), false);
  assert.equal(tokenMatchesAnySecret('short', ['short']), false);
  assert.equal(tokenMatchesAnySecret(sec + 'y', [sec]), false);
});

registerTest('verifyOrderTrackingToken accepts valid token and rejects invalid token', async () => {
  const secret = 'another-secret';
  const orderId = 'order-456';

  const token = await computeOrderTrackingToken(orderId, secret);
  const ok = await verifyOrderTrackingToken(orderId, secret, token);
  assert.equal(ok, true);

  const badSecret = await verifyOrderTrackingToken(orderId, 'wrong-secret', token);
  assert.equal(badSecret, false);

  const badToken = `${token.slice(1)}a`;
  const malformed = await verifyOrderTrackingToken(orderId, secret, badToken);
  assert.equal(malformed, false);
});

registerTest('findExistingBaseOrderId finds the Base order already created for an e-shop order number', () => {
  const orders = [
    { order_id: 501, extra_field_1: 'VB-2026-0001' },
    { order_id: 777, extra_field_1: ' vb-2026-0042 ' },
    { order_id: 640, extra_field_1: 'VB-2026-0042' },
    { order_id: 0, extra_field_1: 'VB-2026-0042' },
  ];
  // shoda bez ohledu na mezery a velikost písmen; při více shodách nejstarší (původní) objednávka
  assert.equal(findExistingBaseOrderId(orders, 'VB-2026-0042'), '640');
  assert.equal(findExistingBaseOrderId(orders, 'VB-2026-0001'), '501');
  // nic nenalezeno → export smí objednávku založit
  assert.equal(findExistingBaseOrderId(orders, 'VB-2026-9999'), null);
  assert.equal(findExistingBaseOrderId([], 'VB-2026-0042'), null);
  assert.equal(findExistingBaseOrderId(undefined, 'VB-2026-0042'), null);
  // prázdné číslo objednávky se nesmí spárovat s objednávkami, které pole nemají vyplněné
  assert.equal(findExistingBaseOrderId([{ order_id: 5, extra_field_1: '' }, { order_id: 6 }], ''), null);
});

registerTest('buildExistingBaseOrderLookupParams searches from the day before the order, including unconfirmed orders', () => {
  const params = buildExistingBaseOrderLookupParams({ created_at: '2026-09-17T10:00:00.000Z', customer_email: ' ucitel@skola.cz ' });
  assert.equal(params.date_from, Math.floor(Date.parse('2026-09-16T10:00:00.000Z') / 1000));
  assert.equal(params.get_unconfirmed_orders, true);
  assert.equal(params.filter_email, 'ucitel@skola.cz');
  // bez e-mailu se filtr neposílá (Base by jinak nevrátil nic)
  assert.equal('filter_email' in buildExistingBaseOrderLookupParams({ created_at: '2026-09-17T10:00:00.000Z', customer_email: '' }), false);
});

registerTest('czechPhoneKind rozliší mobil, pevnou linku a čísla, která v ČR neexistují', () => {
  assert.equal(czechPhoneKind('739 056 178'), 'mobile');
  assert.equal(czechPhoneKind('+420 601 234 987'), 'mobile');
  assert.equal(czechPhoneKind('00420702123987'), 'mobile');
  assert.equal(czechPhoneKind('583 213 910'), 'landline');
  assert.equal(czechPhoneKind('222 333 444'), 'landline');
  assert.equal(czechPhoneKind('910 123 987'), 'landline');

  /** Předvolby, které v ČR nejsou (1xx, 0xx, 609, 700) nebo nejsou pro kurýra (800 bezplatná, 90x prémiová). */
  for (const phone of ['123456789', '012345678', '609123987', '700123987', '800123456', '900123456', '849922929']) {
    assert.equal(czechPhoneKind(phone), null, phone);
  }
  /** Zjevně vymyšlená čísla — samé stejné číslice nebo řada v účastnické části. */
  for (const phone of ['777777777', '999999999', '222222222', '739123456', '602654321']) {
    assert.equal(czechPhoneKind(phone), null, phone);
  }
  assert.equal(czechPhoneKind('73905617'), null);
  assert.equal(czechPhoneKind(''), null);
});

registerTest('checkCzechPhone vyžaduje mobil u jednotlivce a pevnou linku pustí jen škole / firmě', () => {
  assert.deepEqual(checkCzechPhone(' 739 056 178 ', { allowLandline: false }), { ok: true, phone: '+420739056178', kind: 'mobile' });
  assert.deepEqual(checkCzechPhone('583 213 910', { allowLandline: true }), { ok: true, phone: '+420583213910', kind: 'landline' });
  assert.deepEqual(checkCzechPhone('583 213 910', { allowLandline: false }), { ok: false, error: PHONE_CZ_MOBILE_HINT });
  assert.deepEqual(checkCzechPhone('123', { allowLandline: true }), { ok: false, error: PHONE_CZ_HINT });
  assert.deepEqual(checkCzechPhone('777 777 777', { allowLandline: true }), { ok: false, error: PHONE_CZ_NOT_EXISTING_HINT });
  assert.deepEqual(checkCzechPhone('  ', { allowLandline: true }), { ok: false, error: 'Vyplňte telefon.' });
});

registerTest('extractCzechPhone vytáhne platné číslo z textu z Pipedrivu, přednost má mobil', () => {
  assert.equal(extractCzechPhone('tel:583213910'), '+420583213910');
  assert.equal(extractCzechPhone('737152211Plachá'), '+420737152211');
  assert.equal(extractCzechPhone('561111444,774115270'), '+420774115270');
  assert.equal(extractCzechPhone('Kancelář 553 000 111, mobil 731 222 333'), '+420731222333');
  assert.equal(extractCzechPhone('(+420) 739 056 178'), '+420739056178');
  assert.equal(extractCzechPhone('420739056178'), '+420739056178');
  /** Delší řada číslic není telefon — nebereme z ní prvních 9 číslic. */
  assert.equal(extractCzechPhone('879564654654'), null);
  assert.equal(extractCzechPhone('+042721336455'), null);
  assert.equal(extractCzechPhone(''), null);
  assert.equal(extractCzechPhone(null), null);
});

registerTest('checkFullName chce celé jméno a příjmení osoby, ne název školy nebo kabinetu', () => {
  assert.deepEqual(checkFullName('  Jana   Nováková '), { ok: true, name: 'Jana Nováková' });
  for (const name of ['Mgr. Jana Nováková', 'Jana Nováková, Ph.D.', 'Maria de la Cruz', "Anna-Marie O'Brien", 'Ng Li', 'Jan K Novák']) {
    assert.equal(checkFullName(name).ok, true, name);
  }
  for (const name of ['Jana', 'Mgr Jana', 'Mgr. Nováková', 'Jan K.', 'J. Novák', 'test test', 'jana@seznam.cz', 'Novák 123']) {
    assert.deepEqual(checkFullName(name), { ok: false, error: FULL_NAME_HINT }, name);
  }
  for (const name of ['kabinet fyziky', 'Základní škola Kunratice', 'ZŠ Praha 4', 'Sborovna 2. stupeň']) {
    assert.deepEqual(checkFullName(name), { ok: false, error: FULL_NAME_INSTITUTION_HINT }, name);
  }
  assert.deepEqual(checkFullName(''), { ok: false, error: 'Vyplňte jméno a příjmení.' });
  assert.equal(checkFullName(`Jana ${'Nováková'.repeat(15)}`).ok, false);
});

registerTest('prepareBasecomContact opraví telefon z textu a vrátí problémy, kvůli kterým by FF zásilku odmítl', () => {
  assert.deepEqual(
    prepareBasecomContact({ deliveryFullname: ' Jana  Nováková ', phone: 'tel:583213910' }),
    { deliveryFullname: 'Jana Nováková', phone: '+420583213910', issues: [] },
  );

  const bad = prepareBasecomContact({ deliveryFullname: 'Jana', phone: '' });
  assert.equal(bad.deliveryFullname, 'Jana');
  assert.equal(bad.phone, '');
  assert.deepEqual(bad.issues, ['Jméno příjemce „Jana“ není celé jméno a příjmení.', 'Chybí telefon.']);

  const badPhone = prepareBasecomContact({ deliveryFullname: 'Jana Nováková', phone: '+042721336455' });
  assert.equal(badPhone.phone, '+042721336455');
  assert.deepEqual(badPhone.issues, ['Telefon „+042721336455“ není platné české číslo.']);
});

registerTest('trimCompanyNameForBase keeps short names, normalizes whitespace, trims to Base limit', () => {
  assert.equal(BASE_COMPANY_MAX_LENGTH, 156);

  /** Krátký název projde beze změny. */
  assert.equal(
    trimCompanyNameForBase('Základní škola a Mateřská škola Praha 4'),
    'Základní škola a Mateřská škola Praha 4',
  );

  /** Vícenásobné mezery / odřádkování se znormalizují na jednu mezeru. */
  assert.equal(
    trimCompanyNameForBase('  Základní  škola\n Kolín,   Bezručova 980  '),
    'Základní škola Kolín, Bezručova 980',
  );

  /** Delší název než 156 znaků se ořízne přesně na limit. */
  const longName = 'Základní škola a Mateřská škola s rozšířenou výukou jazyků '.repeat(4).trim();
  assert.ok(longName.length > BASE_COMPANY_MAX_LENGTH);
  const trimmed = trimCompanyNameForBase(longName);
  assert.equal(trimmed?.length, BASE_COMPANY_MAX_LENGTH);
  assert.equal(trimmed, longName.slice(0, BASE_COMPANY_MAX_LENGTH));

  /** Prázdný / whitespace-only / null vstup vrací null. */
  assert.equal(trimCompanyNameForBase(''), null);
  assert.equal(trimCompanyNameForBase('   '), null);
  assert.equal(trimCompanyNameForBase(null), null);
  assert.equal(trimCompanyNameForBase(undefined), null);
});

registerTest('workflow promote-main-to-production.yml contains manual promote safeguards', () => {
  const workflowPath = resolve(process.cwd(), '.github/workflows/promote-main-to-production.yml');
  const raw = readFileSync(workflowPath, 'utf8');

  assert.ok(/on:\n\s*workflow_dispatch:/m.test(raw), 'workflow_dispatch trigger is present');
  assert.ok(/required:\s*true/.test(raw), 'manual inputs include required fields');
  assert.ok(/release_tag:/.test(raw), 'release_tag input exists');
  assert.ok(/reason:/.test(raw), 'reason input exists');
  assert.ok(/promote_strategy:/.test(raw), 'promote_strategy input exists');
  assert.ok(/git merge --no-edit origin\/main/.test(raw), 'default merge strategy uses merge commit');
  assert.ok(/git merge --ff-only origin\/main/.test(raw), 'ff-only strategy is supported');
  assert.ok(/Create release tag/.test(raw), 'release tag step exists');
  assert.ok(/Audit summary/.test(raw), 'audit summary step exists');
});

registerTest('allocateSubjectBundleQuantities applies 10+1 bonus per title (set size = paidItemCount)', () => {
  /**
   * Akce 10+1: paidItemCount=10 = velikost sady (počet ks v košíku spouštějící bonus),
   * freeItemCount=1 = ks zdarma v sadě. Tj. na každých 10 ks téhož titulu 1 zdarma (zaplatí 9).
   * Mix titulů NESMÍ vygenerovat bonus.
   */
  const bundle: ProductBundleRecord = {
    id: 'b1',
    title: 'Matematika 2. stupeň — 10+1',
    productIds: [],
    bundlePriceHaler: 0,
    bundleKind: 'nx_plus_one_subject',
    bundleSubjectLabels: ['Matematika 2. stupeň'],
    paidItemCount: 10,
    freeItemCount: 1,
  };

  const products = [
    {
      id: 'PM6100',
      name: 'PM6100',
      category: 'Matematika 2. stupeň',
      type: 'workbook',
      shoptetId: 'PM6100',
      priceAmount: 199,
    },
    {
      id: 'PM6200',
      name: 'PM6200',
      category: 'Matematika 2. stupeň',
      type: 'workbook',
      shoptetId: 'PM6200',
      priceAmount: 249,
    },
  ];

  /** 5+5 mix → ani jeden titul nedosáhl 10 → 0 zdarma. */
  const mix5plus5 = allocateSubjectBundleQuantities(products, bundle, { PM6100: 5, PM6200: 5 });
  assert.ok(mix5plus5, 'allocate should not return null for valid selection');
  assert.equal(mix5plus5!.length, 10, '10 jednotek dohromady');
  assert.equal(mix5plus5!.filter((u) => u.isFree).length, 0, 'mix titulů: 0 ks zdarma');

  /** 10 ks PM6100 → floor(10/10)=1 sada → 1 zdarma, 9 placených. */
  const tenPM6100 = allocateSubjectBundleQuantities(products, bundle, { PM6100: 10 });
  assert.ok(tenPM6100);
  assert.equal(tenPM6100!.length, 10);
  assert.equal(tenPM6100!.filter((u) => u.isFree).length, 1, '10 ks → 1 zdarma');

  /** 11 ks PM6100 → floor(11/10)=1 sada → 1 zdarma, 10 placených. */
  const elevenPM6100 = allocateSubjectBundleQuantities(products, bundle, { PM6100: 11 });
  assert.ok(elevenPM6100);
  assert.equal(elevenPM6100!.length, 11);
  assert.equal(elevenPM6100!.filter((u) => u.isFree).length, 1, '11 ks → 1 zdarma');
  assert.equal(elevenPM6100!.filter((u) => u.isFree)[0].productId, 'PM6100');

  /** 11× PM6100 + 5× PM6200 → 1 PM6100 zdarma, PM6200 plná cena (5 < 10). */
  const mixedWithSet = allocateSubjectBundleQuantities(products, bundle, { PM6100: 11, PM6200: 5 });
  assert.ok(mixedWithSet);
  assert.equal(mixedWithSet!.length, 16);
  const free = mixedWithSet!.filter((u) => u.isFree);
  assert.equal(free.length, 1, 'jen 1 zdarma');
  assert.equal(free[0].productId, 'PM6100', 'zdarma musí být z titulu, který dosáhl sady');

  /** 21× PM6100 → floor(21/10)=2 sady → 2 zdarma (regression test pro screenshot scenario). */
  const screenshotCase = allocateSubjectBundleQuantities(products, bundle, { PM6100: 21 });
  assert.ok(screenshotCase);
  assert.equal(screenshotCase!.filter((u) => u.isFree).length, 2, '21 ks → 2 zdarma');

  /** 22× PM6100 → floor(22/10)=2 sady → 2 zdarma (popis akce „22 ks → 2 zdarma“). */
  const twoSets = allocateSubjectBundleQuantities(products, bundle, { PM6100: 22 });
  assert.ok(twoSets);
  assert.equal(twoSets!.filter((u) => u.isFree).length, 2);

  /** Cena placených: 5+5 mix → katalog 5×199 + 5×249 = 224000 hal (žádný bonus). */
  const paidMix = subjectBundleSelectionPaidListSumHaler(products, bundle, { PM6100: 5, PM6200: 5 });
  assert.equal(paidMix, 5 * 19900 + 5 * 24900);

  /** Cena placených: 10× PM6100 → 9×199 = 179100 hal (1 zdarma). */
  const paidTen = subjectBundleSelectionPaidListSumHaler(products, bundle, { PM6100: 10 });
  assert.equal(paidTen, 9 * 19900, '10 ks: zaplatí za 9');

  /** Cena placených: 11× PM6100 → 10×199 = 199000 hal (1 zdarma). */
  const paidEleven = subjectBundleSelectionPaidListSumHaler(products, bundle, { PM6100: 11 });
  assert.equal(paidEleven, 10 * 19900);

  /** Cena placených: 21× PM6100 → 19×199 = 378100 hal (2 zdarma) — screenshot. */
  const paidTwentyOne = subjectBundleSelectionPaidListSumHaler(products, bundle, { PM6100: 21 });
  assert.equal(paidTwentyOne, 19 * 19900, '21 ks: zaplatí za 19 (2 zdarma)');
});

registerTest('subjectBundleQtySummary aggregates per-title counts and needs (set size = paid)', () => {
  const bundle: ProductBundleRecord = {
    id: 'b1',
    title: 'X',
    productIds: [],
    bundlePriceHaler: 0,
    bundleKind: 'nx_plus_one_subject',
    bundleSubjectLabels: ['Matematika 2. stupeň'],
    paidItemCount: 10,
    freeItemCount: 1,
  };

  /** Mix 5+5: žádný bonus; nejmenší zbývající ks pro další sadu = 10-5 = 5. */
  const s1 = subjectBundleQtySummary(bundle, { PM6100: 5, PM6200: 5 });
  assert.ok(s1);
  assert.equal(s1!.total, 10);
  assert.equal(s1!.setSize, 10, 'sada má 10 ks v košíku');
  assert.equal(s1!.paidPerSet, 9, 'placených v sadě = paid − free');
  assert.equal(s1!.freePerSet, 1);
  assert.equal(s1!.completeSets, 0);
  assert.equal(s1!.freePieces, 0);
  assert.equal(s1!.paidPieces, 10);
  assert.equal(s1!.needsForNextSet, 5, 'minimální zbývající kusů u libovolného titulu');
  assert.equal(s1!.isValidMultiple, false);

  /** 11+5: PM6100 1 sada uzavřená (zbytek 1, need=9), PM6200 zbytek 5 (need=5). Min=5. */
  const s2 = subjectBundleQtySummary(bundle, { PM6100: 11, PM6200: 5 });
  assert.ok(s2);
  assert.equal(s2!.completeSets, 1);
  assert.equal(s2!.freePieces, 1);
  assert.equal(s2!.paidPieces, 15);
  assert.equal(s2!.needsForNextSet, 5, 'PM6200 zbytek 5: 10-5 = 5');
  assert.equal(s2!.isValidMultiple, false);

  /** Čistých 20 PM6100: 2 sady, žádný zbytek, isValidMultiple=true. */
  const s3 = subjectBundleQtySummary(bundle, { PM6100: 20 });
  assert.ok(s3);
  assert.equal(s3!.completeSets, 2);
  assert.equal(s3!.freePieces, 2);
  assert.equal(s3!.paidPieces, 18);
  assert.equal(s3!.needsForNextSet, 0);
  assert.equal(s3!.isValidMultiple, true);

  /** 21 PM6100 (screenshot): 2 sady, zbytek 1, need=9, isValidMultiple=false ale 2 zdarma. */
  const s4 = subjectBundleQtySummary(bundle, { PM6100: 21 });
  assert.ok(s4);
  assert.equal(s4!.completeSets, 2);
  assert.equal(s4!.freePieces, 2, '21 ks → 2 zdarma');
  assert.equal(s4!.paidPieces, 19);
  assert.equal(s4!.needsForNextSet, 9, 'do třetí sady chybí 9 ks');

  /** Screenshot: PM6100=17, PM6200=17, PM7100=14, PM7200=14, PM8101=18, PM8201=18, PM9100=21, PM9200=21
      → 2+2+1+1+1+1+1+1 = NEFUN... počítám per titul:
      17→1, 17→1, 14→1, 14→1, 18→1, 18→1, 21→2, 21→2 → 10 free; min(7,7,4,4,8,8,1,1)→need 10-8=2. */
  const sScreenshot = subjectBundleQtySummary(bundle, {
    a: 17, b: 17, c: 14, d: 14, e: 18, f: 18, g: 21, h: 21,
  });
  assert.ok(sScreenshot);
  assert.equal(sScreenshot!.total, 140);
  assert.equal(sScreenshot!.freePieces, 10, 'celkem 10 zdarma napříč tituly');
  assert.equal(sScreenshot!.paidPieces, 130);
  assert.equal(sScreenshot!.needsForNextSet, 2, 'min remainder: 18%10=8 → need=2');
});

registerTest('deploy-edge-functions.yml has protected deploy requirements', () => {
  const workflowPath = resolve(process.cwd(), '.github/workflows/deploy-edge-functions.yml');
  const raw = readFileSync(workflowPath, 'utf8');

  assert.ok(/workflow_dispatch:/.test(raw), 'workflow supports manual dispatch');
  assert.ok(/SUPABASE_ACCESS_TOKEN/.test(raw), 'SUPABASE_ACCESS_TOKEN secret is required');
  assert.ok(/supabase functions deploy/.test(raw), 'edge functions deploy command is present');
  assert.ok(/permissions:/.test(raw), 'permissions block is configured');
});

registerTest('vividbooks presence cookie decodes what the app writes', () => {
  /** Stejné kódování jako `frontend/src/app/services/cross-site-presence.ts` ve vividbooks-ultra. */
  const encode = (payload: unknown) =>
    Buffer.from(JSON.stringify(payload), 'utf8')
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');

  const presence = parsePresenceValue(
    encode({
      v: 1,
      name: 'Jana Nováková',
      email: 'jana@example.cz',
      school: 'ZŠ Komenského',
      at: Date.now(),
    }),
  );

  assert.ok(presence, 'platná cookie se má rozparsovat');
  assert.equal(presence!.name, 'Jana Nováková');
  assert.equal(presence!.email, 'jana@example.cz');
  assert.equal(presence!.school, 'ZŠ Komenského');
  assert.equal(presence!.avatar, undefined);
  assert.equal(presenceFirstName(presence), 'Jana');

  const staleMs = 31 * 24 * 60 * 60 * 1000;
  assert.equal(
    parsePresenceValue(encode({ v: 1, name: 'Jana', at: Date.now() - staleMs })),
    null,
    'starší než měsíc už uživatele nepředstíráme',
  );
  assert.equal(
    parsePresenceValue(encode({ v: 2, name: 'Jana', at: Date.now() })),
    null,
    'neznámá verze se ignoruje',
  );
  assert.equal(
    parsePresenceValue(encode({ v: 1, name: '   ', at: Date.now() })),
    null,
    'bez jména nemáme co zobrazit',
  );
  assert.equal(parsePresenceValue('nonsense!!'), null, 'poškozená hodnota nesmí shodit web');
  assert.equal(presenceFirstName(null), '');
});

registerTest('rozcestník aplikací přijme jen známé volby', () => {
  assert.equal(parseAppEntryChoice('nova'), 'nova');
  assert.equal(parseAppEntryChoice('puvodni'), 'puvodni');
  assert.equal(parseAppEntryChoice('neco jineho'), null);
  assert.equal(parseAppEntryChoice(null), null);

  assert.ok(
    appEntryTargetUrl('nova').startsWith('https://nove.vividbooks.com'),
    'nová volba vede do nové aplikace',
  );
  assert.ok(
    appEntryTargetUrl('puvodni').startsWith('https://app.vividbooks.com'),
    'původní volba vede do staré aplikace',
  );
});

registerTest('zapamatovaná volba aplikace přežije i zablokované úložiště', () => {
  const original = Reflect.get(globalThis, 'window');
  const store = new Map<string, string>();

  try {
    Reflect.set(globalThis, 'window', {
      localStorage: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => void store.set(key, value),
        removeItem: (key: string) => void store.delete(key),
      },
    });

    assert.equal(readAppEntryChoice(), null, 'bez volby se ptáme');
    rememberAppEntryChoice('puvodni');
    assert.equal(readAppEntryChoice(), 'puvodni');
    forgetAppEntryChoice();
    assert.equal(readAppEntryChoice(), null, 'po zapomenutí se ptáme znovu');

    Reflect.set(globalThis, 'window', {
      get localStorage(): never {
        throw new Error('storage blocked');
      },
    });
    assert.equal(readAppEntryChoice(), null, 'zablokované úložiště nesmí shodit rozcestník');
    rememberAppEntryChoice('nova');
  } finally {
    if (original === undefined) {
      Reflect.deleteProperty(globalThis, 'window');
    } else {
      Reflect.set(globalThis, 'window', original);
    }
  }
});

/**
 * Adresy z Pipedrive → Base. Regrese: u českých adres jen s číslem popisným Pipedrive neplní
 * `street_number` (Google to vrací jako `premise`), takže se ulice skládala bez čísla —
 * „Pod Šternberkem 306" končilo v Base jako „Pod Šternberkem".
 */
registerTest('parseFreeFormAddress rozloží české adresy včetně názvu země', () => {
  assert.deepEqual(parseFreeFormAddress('Hradská 506, 747 64 Velká Polom, Česko'), {
    street: 'Hradská 506',
    city: 'Velká Polom',
    zip: '74764',
  });
  assert.deepEqual(parseFreeFormAddress('Pod Šternberkem 306, 763 02 Zlín 4-Louky, Czechia'), {
    street: 'Pod Šternberkem 306',
    city: 'Zlín 4-Louky',
    zip: '76302',
  });

  for (const country of ['Česko', 'ČR', 'Česká republika', 'Czechia', 'Czech Republic', 'Slovensko']) {
    const parsed = parseFreeFormAddress(`Hradská 506, 747 64 Velká Polom, ${country}`);
    assert.equal(parsed.city, 'Velká Polom', `název země „${country}" nesmí zůstat v městě`);
    assert.equal(parsed.street, 'Hradská 506', `název země „${country}"`);
  }
});

registerTest('streetHasHouseNumber a looksLikeRegionName rozpoznají nedoručitelnou ulici', () => {
  assert.equal(streetHasHouseNumber('Hradská 506'), true);
  assert.equal(streetHasHouseNumber('Tlumačovská 1237/32'), true);
  assert.equal(streetHasHouseNumber('Pod Šternberkem'), false);
  assert.equal(looksLikeRegionName('Jihomoravský kraj'), true);
  assert.equal(looksLikeRegionName('Kraslická'), false);
});

registerTest('preferStreetWithHouseNumber doplní číslo popisné jen u téže ulice', () => {
  assert.equal(preferStreetWithHouseNumber('Pod Šternberkem', 'Pod Šternberkem 306'), 'Pod Šternberkem 306');
  assert.equal(preferStreetWithHouseNumber('Hradská 506', 'Hradská 12'), 'Hradská 506');
  assert.equal(preferStreetWithHouseNumber('Hradská', 'Opavská 417'), 'Hradská');
  assert.equal(preferStreetWithHouseNumber('', 'Hradská 506'), 'Hradská 506');
  assert.equal(preferStreetWithHouseNumber('Hradská', ''), 'Hradská');
});

registerTest('adresa z Pipedrive Person si zachová číslo popisné z formatted_address', () => {
  assert.deepEqual(
    personPostalLine({
      postal_address: {
        route: 'Pod Šternberkem',
        locality: 'Zlín',
        sublocality: 'Louky',
        postal_code: '763 02',
        formatted_address: 'Pod Šternberkem 306, 763 02 Zlín 4-Louky, Czechia',
      },
    }),
    { street: 'Pod Šternberkem 306', city: 'Zlín', zip: '76302' },
  );

  /** Kompletní strukturovaná podpole (s číslem orientačním) se nesmí přepsat parsovaným textem. */
  assert.deepEqual(
    personPostalLine({
      postal_address: {
        route: 'Tlumačovská',
        street_number: '1237/32',
        locality: 'Praha 5 - Stodůlky',
        postal_code: '15500',
        formatted_address: 'Tlumačovská 1237/32, 155 00 Praha 5-Stodůlky, Czechia',
      },
    }),
    { street: 'Tlumačovská 1237/32', city: 'Praha 5 - Stodůlky', zip: '15500' },
  );
});

registerTest('adresa z Pipedrive Organization si zachová číslo popisné z org.address', () => {
  assert.deepEqual(
    orgAddressLine({
      address: 'Hradská 506, 747 64 Velká Polom, Česko',
      address_route: 'Hradská',
      address_locality: 'Velká Polom',
      address_postal_code: '747 64',
    }),
    { street: 'Hradská 506', city: 'Velká Polom', zip: '74764' },
  );
});

registerTest('enrichCzechAddressParts zahodí kraj místo ulice a přesune ulici z pole město', async () => {
  assert.deepEqual(
    await enrichCzechAddressParts(
      { street: 'Jihomoravský kraj', city: 'Rajhrad', zip: '66461' },
      { geocodeDisabled: true },
    ),
    { street: '', city: 'Rajhrad', zip: '66461' },
  );

  assert.deepEqual(
    await enrichCzechAddressParts(
      { street: 'Osvobození', city: 'Osvobození 535', zip: '27303' },
      { geocodeDisabled: true },
    ),
    { street: 'Osvobození 535', city: '', zip: '27303' },
  );

  /** Města s číslem („Zlín 4-Louky", „Praha 5") nejsou ulice — nesmí se přesouvat. */
  assert.deepEqual(
    await enrichCzechAddressParts(
      { street: 'Pod Šternberkem 306', city: 'Zlín 4-Louky', zip: '76302' },
      { geocodeDisabled: true },
    ),
    { street: 'Pod Šternberkem 306', city: 'Zlín 4-Louky', zip: '76302' },
  );
});

/** Edge funkce běží v Deno; pro test stačí `Deno.env` a stub `fetch` bez sítě. */
async function withStubbedRuntime(
  env: Record<string, string>,
  respondWith: (url: string) => unknown,
  run: () => Promise<void>,
) {
  const originalFetch = globalThis.fetch;
  const originalDeno = Reflect.get(globalThis, 'Deno');
  Reflect.set(globalThis, 'Deno', { env: { get: (key: string) => env[key] } });
  globalThis.fetch = ((input: string | URL | Request) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    return Promise.resolve(
      new Response(JSON.stringify(respondWith(url)), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
  }) as typeof fetch;

  try {
    await run();
  } finally {
    globalThis.fetch = originalFetch;
    if (originalDeno === undefined) {
      Reflect.deleteProperty(globalThis, 'Deno');
    } else {
      Reflect.set(globalThis, 'Deno', originalDeno);
    }
  }
}

registerTest('geocoding přebírá číslo popisné z komponenty premise a ignoruje kraj', async () => {
  await withStubbedRuntime(
    { GOOGLE_MAPS_API_KEY: 'test-key' },
    () => ({
      status: 'OK',
      results: [{
        address_components: [
          { long_name: '306', types: ['premise'] },
          { long_name: 'Pod Šternberkem', types: ['route'] },
          { long_name: 'Zlín', types: ['locality'] },
          { long_name: '763 02', types: ['postal_code'] },
        ],
        formatted_address: 'Pod Šternberkem 306, 763 02 Zlín 4-Louky, Czechia',
      }],
    }),
    async () => {
      assert.deepEqual(await geocodeFreeFormAddressViaGoogle('Pod Šternberkem, 76302 Zlín'), {
        street: 'Pod Šternberkem 306',
        city: 'Zlín',
        zip: '76302',
      });
    },
  );

  await withStubbedRuntime(
    { GOOGLE_MAPS_API_KEY: 'test-key' },
    () => ({
      status: 'OK',
      results: [{
        address_components: [
          { long_name: 'Rajhrad', types: ['locality'] },
          { long_name: 'Jihomoravský kraj', types: ['administrative_area_level_1'] },
          { long_name: '664 61', types: ['postal_code'] },
        ],
        formatted_address: 'Jihomoravský kraj, 664 61 Rajhrad, Czechia',
      }],
    }),
    async () => {
      assert.deepEqual(await geocodeFreeFormAddressViaGoogle('664 61 Rajhrad'), {
        street: '',
        city: 'Rajhrad',
        zip: '66461',
      });
    },
  );
});

registerTest('ARES doplní číslo popisné jen tam, kde sídlo odpovídá adrese z dealu', async () => {
  /** Skutečné sídlo IČO 27670899 (ANSA Knihy) — zdroj čísla popisného u dealů z Pipedrive. */
  const ares = {
    sidlo: { nazevUlice: 'Pod Šternberkem', cisloDomovni: 306, nazevObce: 'Zlín', psc: 76302 },
  };

  await withStubbedRuntime({}, () => ares, async () => {
    assert.deepEqual(
      await enrichCzechAddressParts(
        { street: 'Pod Šternberkem', city: 'Zlín 4-Louky', zip: '76302' },
        { geocodeDisabled: true, ico: '27670899' },
      ),
      { street: 'Pod Šternberkem 306', city: 'Zlín 4-Louky', zip: '76302' },
    );

    /** Jiné PSČ = jiné místo (deal na adresu školy, sídlo distributora jinde) — ARES se nepoužije. */
    assert.deepEqual(
      await enrichCzechAddressParts(
        { street: 'Hradská', city: 'Velká Polom', zip: '74764' },
        { geocodeDisabled: true, ico: '27670899' },
      ),
      { street: 'Hradská', city: 'Velká Polom', zip: '74764' },
    );
  });
});

registerTest('ARES doplní PSČ i u obcí, kde se sídlo hlásí na městskou část', async () => {
  /**
   * Reálný případ — deal 26877, ZŠ Zelená 42 Ostrava (IČO 70933987). Adresa z PD měla obec
   * „Ostrava", ARES vrací `textovaAdresa` s městskou částí „Moravská Ostrava". Dřív se kvůli
   * tomu rozdílu zahodilo správné PSČ 70200 a do Base šla objednávka bez PSČ.
   */
  const ares = {
    sidlo: {
      textovaAdresa: 'Zelená 1406/42, Moravská Ostrava, 702 00 Ostrava',
      nazevUlice: 'Zelená',
      cisloDomovni: 1406,
      cisloOrientacni: 42,
      nazevObce: 'Ostrava',
      nazevCastiObce: 'Moravská Ostrava',
      psc: 70200,
    },
  };

  await withStubbedRuntime({}, () => ares, async () => {
    assert.deepEqual(
      await enrichCzechAddressParts(
        { street: 'Zelená 1406/42', city: 'Ostrava', zip: '' },
        { geocodeDisabled: true, ico: '70933987' },
      ),
      { street: 'Zelená 1406/42', city: 'Ostrava', zip: '70200' },
    );
  });

  /** Shodná ulice s číslem popisným = tatáž adresa, i když deal uvádí městskou část. */
  await withStubbedRuntime({}, () => ares, async () => {
    assert.deepEqual(
      await enrichCzechAddressParts(
        { street: 'Zelená 1406/42', city: 'Moravská Ostrava', zip: '' },
        { geocodeDisabled: true, ico: '70933987' },
      ),
      { street: 'Zelená 1406/42', city: 'Moravská Ostrava', zip: '70200' },
    );
  });

  /** Jiná ulice v jiné obci zůstává „jiné místo" — sídlo distributora se nesmí přetáhnout. */
  await withStubbedRuntime({}, () => ares, async () => {
    assert.deepEqual(
      await enrichCzechAddressParts(
        { street: 'Hradská 506', city: 'Velká Polom', zip: '' },
        { geocodeDisabled: true, ico: '70933987' },
      ),
      { street: 'Hradská 506', city: 'Velká Polom', zip: '' },
    );
  });
});

registerTest('ARES: adresa bez názvu ulice se skládá z obce a čísla popisného', async () => {
  await withStubbedRuntime(
    {},
    () => ({ sidlo: { cisloDomovni: 123, nazevObce: 'Velká Polom', psc: 74764 } }),
    async () => {
      assert.deepEqual(
        await enrichCzechAddressParts(
          { street: '', city: 'Velká Polom', zip: '' },
          { geocodeDisabled: true, ico: '70933987' },
        ),
        { street: 'Velká Polom 123', city: 'Velká Polom', zip: '74764' },
      );
    },
  );
});

registerTest('Nominatim doplní PSČ bez API klíče', async () => {
  const osmResult = [{
    address: {
      road: 'Zelená',
      house_number: '1406/42',
      suburb: 'Moravská Ostrava',
      city: 'Ostrava',
      postcode: '702 00',
      country_code: 'cz',
    },
  }];

  await withStubbedRuntime({}, () => osmResult, async () => {
    assert.deepEqual(await geocodeFreeFormAddressViaNominatim('Zelená 1406/42, Ostrava'), {
      street: 'Zelená 1406/42',
      city: 'Ostrava',
      zip: '70200',
    });
  });

  /** Malé obce nemají v OSM `city`, jen `village` / `town`. */
  await withStubbedRuntime(
    {},
    () => [{ address: { village: 'Velká Polom', postcode: '747 64' } }],
    async () => {
      assert.deepEqual(await geocodeFreeFormAddressViaNominatim('Velká Polom'), {
        street: '',
        city: 'Velká Polom',
        zip: '74764',
      });
    },
  );
});

registerTest('bez Google klíče se PSČ dohledá přes OSM fallback', async () => {
  /**
   * Google Geocoding vrací `REQUEST_DENIED`, dokud má projekt vypnutou fakturaci — přesně to se
   * dělo v produkci. Bez záložního geokodéru by objednávka bez IČO zůstala trvale bez PSČ.
   */
  await withStubbedRuntime(
    { GOOGLE_MAPS_API_KEY: 'test-key' },
    (url) =>
      url.includes('maps.googleapis.com')
        ? { status: 'REQUEST_DENIED', error_message: 'You must enable Billing' }
        : [{ address: { road: 'Zelená', house_number: '1406/42', city: 'Ostrava', postcode: '702 00' } }],
    async () => {
      assert.deepEqual(
        await enrichCzechAddressParts({ street: 'Zelená 1406/42', city: 'Ostrava', zip: '' }, {}),
        { street: 'Zelená 1406/42', city: 'Ostrava', zip: '70200' },
      );
    },
  );
});

registerTest('distributorContactPersonName: s.r.o. nepoužije jako jméno osoby', () => {
  assert.equal(looksLikeLegalEntityName('Baar Group s.r.o.'), true);
  assert.equal(looksLikeLegalEntityName('EUROMEDIA GROUP, a.s.'), true);
  assert.equal(looksLikeLegalEntityName('ALBRA, spol. s r.o.'), true);
  assert.equal(looksLikeLegalEntityName('Jana Hrabačková'), false);
  assert.equal(looksLikeLegalEntityName('Petr Ježek'), false);

  assert.equal(
    distributorContactPersonName('Baar Group s.r.o.', 'peterek@baargroup.cz'),
    'Peterek',
  );
  assert.equal(
    distributorContactPersonName('EUROMEDIA GROUP, a.s.', 'polscakova.jaroslava@euromedia.cz'),
    'Polscakova Jaroslava',
  );
  assert.equal(
    distributorContactPersonName('Jana Hrabačková', 'jana.hrabackova@email.cz'),
    'Jana Hrabačková',
  );
  assert.equal(
    distributorContactPersonName('Petr Ježek', 'knihyjezek01@seznam.cz'),
    'Petr Ježek',
  );
  assert.equal(
    distributorContactPersonName('', 'ucebnice@ansa.cz'),
    'Ucebnice',
  );
});

registerTest('parseSellableWarehouseQuantity nesmí schovat fulfilment za záporný výchozí sklad', () => {
  const zk1000Stock = {
    product_id: 572787922,
    stock: {
      bl_132291: -23,
      bl_999001: 150,
    },
  };

  assert.equal(parseSellableWarehouseQuantity(zk1000Stock, 'bl_132291'), 150);

  assert.equal(
    parseSellableWarehouseQuantity({ stock: { bl_132291: 42 } }, 'bl_132291'),
    42,
  );

  assert.equal(
    parseSellableWarehouseQuantity({ stock: { bl_132291: -23 } }, 'bl_132291'),
    -23,
  );

  assert.equal(
    parseSellableWarehouseQuantity({ stock: { bl_1: 10, bl_2: 5 } }, 'bl_1'),
    15,
  );

  assert.equal(
    parseSellableWarehouseQuantity({
      stock: { bl_132291: -23, fulfillment_88: 180, shop_1: 180 },
    }, 'bl_132291'),
    180,
  );

  assert.equal(parseSellableWarehouseQuantity(null, 'bl_132291'), null);
});

registerTest('resolveStockLookupSku přeskočí Shoptet placeholder new a vezme ZK1000', () => {
  const inventory = [
    { sku: 'ZK1000', productId: '572787922', quantity: 150 },
    { sku: 'PC1000-C10', productId: '1', quantity: 2 },
    { sku: 'PC1000', productId: '2', quantity: 3 },
  ];

  assert.equal(
    resolveStockLookupSku(['new', 'ZK1000'], inventory),
    'ZK1000',
  );

  const packs = computeEffectiveStockQuantity('PC1000', inventory);
  assert.equal(packs.quantity, 23);
  assert.equal(packs.baseQuantity, 3);
  assert.equal(packs.packContributions.length, 1);
  assert.equal(packs.packContributions[0].unitQuantity, 20);

  const cartonOverSoldLoose = computeEffectiveStockQuantity('ZK1000', [
    { sku: 'ZK1000', productId: '572787922', quantity: -23 },
    { sku: 'ZK1000-C10', productId: '1', quantity: 12 },
  ]);
  assert.equal(cartonOverSoldLoose.quantity, 120);
  assert.equal(cartonOverSoldLoose.baseQuantity, -23);
  assert.equal(cartonOverSoldLoose.packContributions[0].packSku, 'ZK1000-C10');

  const variantMaps = extractVariantStockMaps({
    product_id: 1,
    stock: { bl_132291: -23 },
    variants: { '99': { bl_132291: 12 } },
  });
  assert.equal(variantMaps['99'].bl_132291, 12);

  const variants = listProductVariants({
    sku: 'ZK1000',
    variants: {
      '99': { sku: 'ZK1000-C10', ean: '', name: 'karton', stock: { bl_132291: 12 } },
    },
  }, variantMaps);
  assert.equal(variants[0].sku, 'ZK1000-C10');
  assert.equal(variants[0].warehouseQuantities.bl_132291, 12);
});

registerTest('fulfilment: „37/37“ a „karton (10ks)“ se přečtou jako kusy a velikost balení', () => {
  assert.equal(parseStockQuantityValue('37/37'), 37);
  assert.equal(parseStockQuantityValue('267 / 267'), 267);
  assert.equal(parseStockQuantityValue('1 250'), 1250);
  assert.equal(parseStockQuantityValue(0), 0);
  assert.equal(parseStockQuantityValue(''), null);
  assert.equal(parseStockQuantityValue('skladem'), null);

  assert.equal(parseUnitsPerPackValue('karton (10ks)'), 10);
  assert.equal(parseUnitsPerPackValue('kus'), null);
  assert.equal(parseUnitsPerPackValue(10), 10);
  assert.equal(parseUnitsPerPackValue(1), null);
});

registerTest('fulfilment: JSON řádky s dvojím kódem dají kusy i kartony pro ZK1000', () => {
  const rows = parseFulfilmentStock(JSON.stringify({
    products: [
      { code: 'DS36066094, ZK1000', quantity: '37/37', unit: 'kus' },
      { code: 'DS36066094-C10, ZK1000-C10', quantity: '267/267', unit: 'karton (10ks)' },
    ],
  }));

  const bySku = new Map(rows.map((row) => [row.sku, row.quantity]));
  assert.equal(bySku.get('ZK1000'), 37);
  assert.equal(bySku.get('DS36066094'), 37);
  assert.equal(bySku.get('ZK1000-C10'), 267);

  /** Sklad Base.com a fulfilmentu se u téhož SKU slučují do jedné mapy skladů. */
  const mergedLooseQuantity = parseSellableWarehouseQuantity(
    { stock: { bl_132291: -23, fulfillment_ff: bySku.get('ZK1000')! } },
    'bl_132291',
  );
  assert.equal(mergedLooseQuantity, 37);

  const effective = computeEffectiveStockQuantity('ZK1000', [
    { sku: 'ZK1000', productId: '572787922', quantity: mergedLooseQuantity },
    { sku: 'ZK1000-C10', productId: 'fulfilment:ZK1000-C10', quantity: bySku.get('ZK1000-C10')! },
  ]);
  assert.equal(effective.quantity, 2707);
  assert.equal(effective.packContributions[0].unitQuantity, 2670);
});

registerTest('fulfilment: bez suffixu -C10 se z velikosti balení dopočítá kartonové SKU', () => {
  const rows = parseFulfilmentStock(JSON.stringify([
    { sku: 'PM2400', quantity: 12, pack_size: 10 },
  ]));

  assert.deepEqual(rows, [{ sku: 'PM2400-C10', quantity: 12, unitsPerPack: 10 }]);
});

registerTest('fulfilment: XML i CSV export se přečtou stejně jako JSON', () => {
  const xml = parseFulfilmentStock(`<?xml version="1.0"?><stocks>
    <item><CODE>ZK1000</CODE><STOCK>37</STOCK></item>
    <item><CODE>ZK1000-C10</CODE><STOCK>267</STOCK></item>
  </stocks>`);
  assert.deepEqual(xml.map((row) => [row.sku, row.quantity]), [['ZK1000', 37], ['ZK1000-C10', 267]]);

  const csv = parseFulfilmentStock('kód;množství\nZK1000;37/37\nZK1000-C10;267/267');
  assert.deepEqual(csv.map((row) => [row.sku, row.quantity]), [['ZK1000', 37], ['ZK1000-C10', 267]]);

  assert.deepEqual(parseFulfilmentStock(''), []);
  assert.deepEqual(parseFulfilmentStock('{nevalidni json'), []);
});

registerTest('fulfilment: bez FULFILMENT_STOCK_URL se zdroj nezapne', () => {
  const env: Record<string, string> = {};
  assert.equal(readFulfilmentStockConfig((name) => env[name]), null);

  env.FULFILMENT_STOCK_URL = 'https://ff.example.com/stock';
  env.FULFILMENT_STOCK_TOKEN = 'secret-token';
  const config = readFulfilmentStockConfig((name) => env[name]);
  assert.equal(config?.url, 'https://ff.example.com/stock');
  assert.equal(config?.warehouseKey, 'fulfillment_ff');
  assert.equal(buildFulfilmentRequestHeaders(config!).Authorization, 'Bearer secret-token');

  env.FULFILMENT_STOCK_TOKEN_HEADER = 'X-Api-Key';
  const custom = readFulfilmentStockConfig((name) => env[name])!;
  assert.equal(buildFulfilmentRequestHeaders(custom)['X-Api-Key'], 'secret-token');
  assert.equal(buildFulfilmentRequestHeaders(custom).Authorization, undefined);
});

registerTest('fulfillment.cz: kartonová varianta se nepočítá dvakrát', () => {
  /**
   * Reálná odpověď produkce: kusová varianta má kartony už v `mastercase_*`
   * (37 + 2670 = 2707 ks) a `ZK1000-C10` je stejná zásoba v kartonech.
   */
  const { rows, totalCount, error } = parseFulfilmentCzWarehouseVariants({
    code: 200,
    message: '',
    totalCount: 2,
    data: [
      {
        variant_id: 1887274,
        code: 'DS36066094',
        ext_code: 'ZK1000',
        quantity: 40,
        available_quantity: 37,
        reserved_quantity: 3,
        mastercase_quantity: 2670,
        mastercase_available_quantity: 2670,
      },
      {
        variant_id: 1887275,
        code: 'DS36066094-C10',
        ext_code: 'ZK1000-C10',
        quantity: 267,
        available_quantity: 267,
      },
    ],
  });

  assert.equal(error, null);
  assert.equal(totalCount, 2);

  const bySku = new Map(rows.map((row) => [row.sku, row.quantity]));
  assert.equal(bySku.get('ZK1000'), 2707);
  assert.equal(bySku.get('DS36066094'), 2707);
  assert.equal(bySku.has('ZK1000-C10'), false, 'kartonový řádek se zahodí');
  assert.equal(bySku.has('DS36066094-C10'), false);

  const effective = computeEffectiveStockQuantity('ZK1000', [
    { sku: 'ZK1000', productId: 'ff', quantity: bySku.get('ZK1000')! },
  ]);
  assert.equal(effective.quantity, 2707);

  /** Kartonové SKU bez kusové varianty se naopak přepočte na kusy. */
  const packOnly = parseFulfilmentCzWarehouseVariants({
    data: [{ ext_code: 'PP2100-C10', available_quantity: 5 }],
  });
  assert.equal(packOnly.rows[0].sku, 'PP2100-C10');
  assert.equal(
    computeEffectiveStockQuantity('PP2100', [
      { sku: 'PP2100-C10', productId: 'ff', quantity: 5 },
    ]).quantity,
    50,
  );
});

registerTest('fulfillment.cz: kusy v kartonech se přičtou, rezervace se odečtou', () => {
  /** `mastercase_*` podle dokumentace kusové SKU nezahrnuje, takže se sčítá. */
  const { rows } = parseFulfilmentCzWarehouseVariants({
    code: 200,
    data: [{
      code: 'DS62202039',
      ext_code: 'PM2400',
      quantity: 3,
      available_quantity: 2,
      reserved_quantity: 1,
      mastercase_quantity: 303,
      mastercase_available_quantity: 302,
    }],
  });
  assert.equal(rows.find((row) => row.sku === 'PM2400')?.quantity, 304);

  /** Bez `available_quantity` se dostupnost dopočítá z hrubého stavu. */
  const fallback = parseFulfilmentCzWarehouseVariants({
    data: [{ ext_code: 'PP2100', quantity: 10, reserved_quantity: 4, requested_quantity: 1 }],
  });
  assert.equal(fallback.rows[0].quantity, 5);

  /** Přeprodaná varianta zůstane záporná, ať badge nelže. */
  const oversold = parseFulfilmentCzWarehouseVariants({
    data: [{ ext_code: 'ZK1000', available_quantity: -5 }],
  });
  assert.equal(oversold.rows[0].quantity, -5);
});

registerTest('fulfillment.cz: chybová odpověď a stránkování', () => {
  const failed = parseFulfilmentCzWarehouseVariants({ code: 401, message: 'Unauthorized', data: [] });
  assert.equal(failed.error, 'Unauthorized');
  assert.deepEqual(failed.rows, []);

  assert.deepEqual(parseFulfilmentCzWarehouseVariants(null).rows, []);

  const env: Record<string, string> = { FULFILLMENT_CZ_API_TOKEN: 'ff-token' };
  const config = readFulfilmentCzConfig((name) => env[name])!;
  assert.equal(config.warehouseKey, 'fulfillment_ff');
  assert.equal(
    buildFulfilmentCzPageUrl(config, 1000),
    'https://client.api.fulfillment.cz/v2/fulfillment/warehouse-variants?limit=1000&offset=1000',
  );

  /** Token jde do Authorization bez „Bearer“, jak vyžaduje Fulfillment.cz. */
  assert.equal(buildFulfilmentCzHeaders(config).Authorization, 'ff-token');
  assert.equal(readFulfilmentCzConfig(() => undefined), null);
});

registerTest('fulfillment.cz: token se najde v obou zápisech i pod jiným názvem', () => {
  /** Brand je „Fulfillment.cz“ (dvě L), britské „fulfilment“ má jedno. */
  const single = { FULFILMENT_CZ_API_TOKEN: 'a' };
  assert.equal(readFulfilmentCzConfig((name) => (single as Record<string, string>)[name])?.token, 'a');

  const double = { FULFILLMENT_CZ_API_TOKEN: 'b' };
  assert.equal(readFulfilmentCzConfig((name) => (double as Record<string, string>)[name])?.token, 'b');

  const shortName = { FULFILLMENT_CZ_TOKEN: 'c' };
  assert.equal(readFulfilmentCzConfig((name) => (shortName as Record<string, string>)[name])?.token, 'c');

  /** Neznámý název se dohledá skenem prostředí. */
  const odd = { FULFILLMENTCZ_APIKEY: 'd' };
  assert.equal(
    readFulfilmentCzConfig((name) => (odd as Record<string, string>)[name], () => Object.keys(odd))?.token,
    'd',
  );

  /** S vlastní URL patří token obecnému adaptéru, ne klientovi Fulfillment.cz. */
  const generic = { FULFILMENT_STOCK_TOKEN: 'e', FULFILMENT_STOCK_URL: 'https://x' };
  assert.equal(
    readFulfilmentCzConfig((name) => (generic as Record<string, string>)[name], () => Object.keys(generic)),
    null,
  );

  /** Bez URL obecný adaptér nejde zapnout, takže token patří Fulfillment.cz. */
  const tokenOnly = { FULFILMENT_STOCK_TOKEN: 'g' };
  const fromStockToken = readFulfilmentCzConfig((name) => (tokenOnly as Record<string, string>)[name]);
  assert.equal(fromStockToken?.token, 'g');
  assert.equal(fromStockToken?.url, 'https://client.api.fulfillment.cz/v2/fulfillment/warehouse-variants');

  /** Obecný adaptér zvládne dvojité L stejně jako jedno. */
  const genericDouble = { FULFILLMENT_STOCK_URL: 'https://feed.example/stock', FULFILLMENT_STOCK_TOKEN: 'f' };
  const genericConfig = readFulfilmentStockConfig((name) => (genericDouble as Record<string, string>)[name]);
  assert.equal(genericConfig?.url, 'https://feed.example/stock');
  assert.equal(genericConfig?.token, 'f');
});

registerTest('sanitizeMerchVariantSkus nahradí CODE=new produktovým SKU ZK1000', () => {
  const sanitized = sanitizeMerchVariantSkus({
    type: 'merch',
    shoptetId: 'ZK1000',
    basecomSku: 'ZK1000',
    merchVariants: [{ shoptetId: 'new', label: 'Základní' }],
  });

  assert.equal(sanitized.merchVariants?.[0]?.shoptetId, 'ZK1000');
});

registerTest('email outline roztřídí české popisky bloků', () => {
  assert.equal(classifyOutlineLabel('Blok s nadpisem a žlutou barvou'), 'heading');
  assert.equal(classifyOutlineLabel('Odstavec'), 'paragraph');
  assert.equal(classifyOutlineLabel('Webinář'), 'webinar');
  assert.equal(classifyOutlineLabel('Zvýraznění žlutá'), 'highlight');
  assert.equal(classifyOutlineLabel('Tlačítko'), 'button');

  const blocks = parseOutlineText(
    [
      '=== SKUPINA karta ===',
      'NADPIS: Matematika je priorita',
      'ODSTAVEC: Bla bla bla',
      'WEBINÁŘ: Pozvánka na webinář | slug=matematika-jaro | layout=hero',
      'ZVYRAZNĚNÍ žlutá: Každý jedenáctý sešit zdarma',
    ].join('\n'),
  );
  assert.equal(blocks.length, 1);
  assert.equal(blocks[0].type, 'section');
  assert.equal(blocks[0].items?.length, 4);
  assert.equal(blocks[0].items?.[0].type, 'heading');
  assert.equal(blocks[0].items?.[0].text, 'Matematika je priorita');
  assert.equal(blocks[0].items?.[2].type, 'webinar');
  assert.equal(blocks[0].items?.[2].slug, 'matematika-jaro');

  const html = compileOutlineToHtml(blocks);
  assert.match(html, /data-vb-block="section"/);
  assert.match(html, /Matematika je priorita/);
  assert.match(html, /data-ai-webinar-slug="matematika-jaro"/);
  assert.match(html, /data-vb-block="highlight"/);
});

registerTest('poznámka trial obchodu vysvětlí česky, proč nevznikly kódy a proč je to trial 2.0', () => {
  const note = buildTrialDealNoteText({
    scenario: 'email_used_in_school',
    contactName: 'Jana Nováková',
    email: 'jana@zsplana.cz',
    phone: '777123456',
    position: 'Učitel',
    schoolName: 'ZŠ Planá',
    ico: '12345678',
    subjects: ['Mathematics-2'],
    submittedAt: '28. 8. 2026 14:32',
  });

  /** Důvod, proč API nevydalo kódy — včetně doslovné odpovědi. */
  assert.match(note, /Proč se nevygenerovaly přístupové kódy:/);
  assert.match(note, /e-mail je u školy ve Vividbooks už evidovaný/);
  assert.match(note, /Odpověď API Vividbooks: „Email is used yet\."/);

  /** Vysvětlení labelu i zařazení do pipeline. */
  assert.match(note, /Proč je obchod označený „Trial web \(interactive\) - 2\.0":/);
  assert.match(note, /Zařazení: CZ-Sales-Akvizice-CZ1/);
  assert.match(note, /Další krok:/);

  /** Údaje z formuláře na konci. */
  assert.match(note, /Kontakt: Jana Nováková/);
  assert.match(note, /IČO: 12345678/);
  /** Kódy předmětů se do poznámky píšou česky. */
  assert.match(note, /Předměty: Matematika \(2\. stupeň\)/);
  assert.match(note, /Odesláno: 28\. 8\. 2026 14:32/);

  /** Bez telefonu/pozice se prázdné řádky nevypisují. */
  const minimal = buildTrialDealNoteText({ scenario: 'active_subscription', contactName: 'Petr Malý' });
  assert.ok(!minimal.includes('Telefon:'));
  assert.ok(!minimal.includes('Pozice:'));
  assert.match(minimal, /aktivní placené předplatné/);
  assert.match(minimal, /Odpověď API Vividbooks: „You have active subscription trial yet\."/);
});

registerTest('poznámka u aktivního trialu mluví o nových kódech, ne o odmítnutí', () => {
  const note = buildTrialDealNoteText({ scenario: 'existing_active_trial', contactName: 'Eva Dvořáková' });
  assert.match(note, /Proč se nevygenerovaly nové přístupové kódy:/);
  assert.match(note, /zopakovalo kódy, které škole už běží/);
  /** Tenhle scénář nemá legacy reason — řádek s odpovědí API tedy chybí. */
  assert.ok(!note.includes('Odpověď API Vividbooks'));

  /** Doslovný reason z frontendu má přednost před scénářovým fallbackem. */
  const withReason = buildTrialDealNoteText({
    scenario: 'active_subscription',
    legacyReason: 'Something else happened.',
    legacyMessage: 'Vaše škola už má aktivní předplatné.',
  });
  assert.match(withReason, /Odpověď API Vividbooks: „Something else happened\."/);
  assert.match(withReason, /Zákazník na webu viděl: „Vaše škola už má aktivní předplatné\."/);
});

registerTest('opakovaná žádost se v poznámce označí a HTML varianta ztuční nadpisy', () => {
  const deduped = buildTrialDealNoteText({ scenario: 'email_used_in_school', deduplicated: true });
  assert.match(deduped, /Opakovaná žádost: pro školu už byl v Pipedrive otevřený trial obchod/);

  const html = buildTrialDealNoteHtml({ scenario: 'email_used_in_school', contactName: 'Jan Novák' });
  assert.match(html, /<b>Proč se nevygenerovaly přístupové kódy:<\/b>/);
  assert.match(html, /<b>Další krok:<\/b>/);
  assert.ok(html.includes('<br>'));
  /** Údaje nejsou nadpis — zůstávají bez zvýraznění. */
  assert.ok(html.includes('Kontakt: Jan Novák'));
  assert.ok(!html.includes('<b>Kontakt: Jan Novák</b>'));
  /** Název labelu v textu odpovídá tomu, co se v Pipedrive nastavuje. */
  assert.ok(html.includes(TRIAL_PIPEDRIVE_LABEL_NAME));
});

registerTest('poznámka aktivity je kratší, ale důvod i další krok obsahuje', () => {
  const activityNote = buildTrialActivityNoteText({
    scenario: 'email_used_in_school',
    intro: 'Opětovná žádost o kód.',
    contactName: 'Jana Nováková',
    email: 'jana@zsplana.cz',
    deduplicated: true,
  });
  const lines = activityNote.split('\n');
  assert.equal(lines[0], 'Opětovná žádost o kód.');
  assert.match(activityNote, /Proč se nevygenerovaly přístupové kódy:/);
  assert.match(activityNote, /Odpověď API Vividbooks: „Email is used yet\."/);
  assert.match(activityNote, /Další krok:/);
  assert.match(activityNote, /Zákazník žádal o trial znovu/);
  /** Aktivita nenese celý blok o labelu — ten je v poznámce obchodu. */
  assert.ok(!activityNote.includes('Proč je obchod označený'));
});

registerTest('trial předměty se mapují na option ID pole 9095 a „Jiné" jde na konec', () => {
  assert.deepEqual(mapTrialSubjectsToPipedriveOptionIds(['Mathematics-2', 'Physics']), [311, 309]);
  assert.deepEqual(
    mapTrialSubjectsToPipedriveOptionIds([
      'Physics',
      'Chemistry',
      'Mathematics-1',
      'NaturalHistory',
      'PrimaryScience',
      'CzechLang-1',
      'Other-1',
    ]),
    [309, 310, 311, 312, 413, 414, 319],
  );

  /** Matematika 1. i 2. stupně je stejná volba — bez duplikátu. */
  assert.deepEqual(mapTrialSubjectsToPipedriveOptionIds(['Mathematics-1', 'Mathematics-2']), [311]);

  /** Neznámý kód se zahodí. */
  assert.deepEqual(mapTrialSubjectsToPipedriveOptionIds(['Astronomy', 'Chemistry']), [310]);

  /** „Jiné" nesmí být první — pole typu enum bere jen první ID. */
  assert.deepEqual(sortSubjectOptionIdsOtherLast([319, 312]), [312, 319]);
});

registerTest('pole 9095 typu set: „Other" od legacy API ustoupí konkrétnímu předmětu', () => {
  const meta = { key: 'subjectKey', fieldType: 'set' };

  /** Legacy API předvyplnilo Other; učitel vybral Matematiku a Chemii. */
  assert.deepEqual(
    buildPipedrivePersonSubjectFieldPayload(meta, [311, 310], '319'),
    { subjectKey: [311, 310] },
  );

  /** Konkrétní předměty se sjednotí s dřívějším výběrem, Other zmizí. */
  assert.deepEqual(
    buildPipedrivePersonSubjectFieldPayload(meta, [312], [319, 311]),
    { subjectKey: [311, 312] },
  );

  /** Samotné „Jiné" zůstane „Jiné" — a když už tam je, nic se neposílá. */
  assert.deepEqual(buildPipedrivePersonSubjectFieldPayload(meta, [319], ''), { subjectKey: [319] });
  assert.equal(buildPipedrivePersonSubjectFieldPayload(meta, [319], '319'), null);

  /** Výběr už v poli je → žádný PUT. */
  assert.equal(buildPipedrivePersonSubjectFieldPayload(meta, [311], [311, 312]), null);

  /** Pipedrive vrací volby i jako objekty s `id`. */
  assert.deepEqual(
    buildPipedrivePersonSubjectFieldPayload(meta, [309], [{ id: 319 }]),
    { subjectKey: [309] },
  );
});

registerTest('pole 9095 typu enum: přepíše se prázdné i „Other", ruční předmět zůstane', () => {
  const meta = { key: 'subjectKey', fieldType: 'enum' };

  /** Prázdné pole dostane konkrétní předmět, ne „Other". */
  assert.deepEqual(buildPipedrivePersonSubjectFieldPayload(meta, [319, 312], null), { subjectKey: 312 });

  /** „Other" od legacy API se přepíše skutečným výběrem. */
  assert.deepEqual(buildPipedrivePersonSubjectFieldPayload(meta, [311, 310], 319), { subjectKey: 311 });

  /** Konkrétní předmět vybraný ručně v CRM nepřepisujeme. */
  assert.equal(buildPipedrivePersonSubjectFieldPayload(meta, [311], 312), null);

  /** Jen „Jiné" na vstupu i v poli → není co měnit. */
  assert.equal(buildPipedrivePersonSubjectFieldPayload(meta, [319], 319), null);

  /** Bez pole nebo bez výběru se nic nezapisuje. */
  assert.equal(buildPipedrivePersonSubjectFieldPayload(null, [311], null), null);
  assert.equal(buildPipedrivePersonSubjectFieldPayload(meta, [], 319), null);
});

registerTest('trial z webináře: pozice určuje, na co se ptáme (předmět vs. stupeň)', () => {
  /** Webinářový seznam pozic — jiný než v trial formuláři. */
  assert.equal(trialSubjectQuestionForPosition('Učitel/ka na ZŠ'), 'subjects');
  assert.equal(trialSubjectQuestionForPosition('Učitel/ka na SŠ'), 'subjects');
  assert.equal(trialSubjectQuestionForPosition('Pedagogický pracovník/ce'), 'subjects');
  assert.equal(trialSubjectQuestionForPosition('Ředitel/ka školy'), 'stages');
  assert.equal(trialSubjectQuestionForPosition('Výchovný/á poradce/poradkyně'), 'stages');
  assert.equal(trialSubjectQuestionForPosition('Rodič'), 'none');
  assert.equal(trialSubjectQuestionForPosition('Jiné'), 'none');
  assert.equal(trialSubjectQuestionForPosition(''), 'none');

  /** Seznam pozic z trial formuláře (`/vyzkousejte`). */
  assert.equal(trialSubjectQuestionForPosition('Učitel/ka'), 'subjects');
  assert.equal(trialSubjectQuestionForPosition('Zástupce/kyně ředitele'), 'stages');
  assert.equal(trialSubjectQuestionForPosition('Metodik/čka'), 'stages');
});

registerTest('trial z webináře posílá skutečný výběr — žádný natvrdo 2. stupeň ani „Other"', () => {
  /** Učitel: předměty obou stupňů, stupeň si server odvodí z předmětů. */
  assert.deepEqual(
    buildTrialSubjectFields({
      position: 'Učitel/ka na ZŠ',
      subjects1st: ['Mathematics-1'],
      subjects2nd: ['Physics'],
      schoolStages: ['SchoolStage-2'],
    }),
    { teacherSubjects: ['Mathematics-1', 'Physics'], schoolStages: [] },
  );

  /** Ředitel: jen stupeň, žádné předměty. */
  assert.deepEqual(
    buildTrialSubjectFields({
      position: 'Ředitel/ka školy',
      subjects1st: ['Mathematics-1'],
      subjects2nd: [],
      schoolStages: ['SchoolStage-1'],
    }),
    { teacherSubjects: [], schoolStages: ['SchoolStage-1'] },
  );

  /** Rodič / jiné: do Pipedrive nejde předmět ani stupeň (dřív se posílal `SchoolStage-2`). */
  assert.deepEqual(
    buildTrialSubjectFields({
      position: 'Rodič',
      subjects1st: ['Mathematics-1'],
      subjects2nd: ['Physics'],
      schoolStages: ['SchoolStage-2'],
    }),
    { teacherSubjects: [], schoolStages: [] },
  );
});

registerTest('trial z webináře: bez výběru předmětu/stupně se neodesílá', () => {
  const empty = { subjects1st: [], subjects2nd: [], schoolStages: [] };

  assert.equal(
    trialSubjectSelectionError({ position: 'Učitel/ka na ZŠ', ...empty }),
    'Vyberte prosím alespoň jeden předmět.',
  );
  assert.equal(
    trialSubjectSelectionError({ position: 'Ředitel/ka školy', ...empty }),
    'Vyberte prosím alespoň jeden stupeň školy.',
  );

  /** Stačí jeden předmět z libovolného stupně. */
  assert.equal(
    trialSubjectSelectionError({ position: 'Učitel/ka na ZŠ', ...empty, subjects2nd: ['Chemistry'] }),
    null,
  );
  /** Rodič nic nevybírá — žádost projde. */
  assert.equal(trialSubjectSelectionError({ position: 'Rodič', ...empty }), null);
});

registerTest('registrace na webinář: kódy předmětů se v adminu čtou i se stupněm', () => {
  assert.equal(
    formatTrialSelectionCodes(['Physics', 'Mathematics-1']),
    'Fyzika (2. st.), Matematika (1. st.)',
  );
  assert.equal(formatTrialSelectionCodes(['SchoolStage-1', 'SchoolStage-2']), '1. stupeň, 2. stupeň');
  /** Neznámý kód se zobrazí tak, jak přišel — radši surová hodnota než prázdno. */
  assert.equal(formatTrialSelectionCodes(['Astronomy']), 'Astronomy');
  assert.equal(formatTrialSelectionCodes([]), '');
  assert.equal(formatTrialSelectionCodes(undefined), '');
});

registerTest('MCP: parseEnvFile načte token i s uvozovkami a komentáři', () => {
  const parsed = parseEnvFile(
    ['# komentář', 'export PIPEDRIVE_API_TOKEN="tok en"', "OTHER='hodnota'", 'PRAZDNY=', 'bez_rovnitka'].join('\n'),
  );

  assert.equal(parsed.PIPEDRIVE_API_TOKEN, 'tok en');
  assert.equal(parsed.OTHER, 'hodnota');
  assert.equal(parsed.PRAZDNY, '');
  assert.equal('bez_rovnitka' in parsed, false);
});

registerTest('MCP: readApiToken sáhne do .env, když Cursor nedosadí ${env:…}', () => {
  const envFile = resolve(process.cwd(), 'scripts/mcp/__fixtures__/token.env');

  assert.equal(readApiToken({ PIPEDRIVE_API_TOKEN: 'z-prostredi' }, envFile), 'z-prostredi');
  assert.equal(readApiToken({ PIPEDRIVE_API_TOKEN: '${env:PIPEDRIVE_API_TOKEN}' }, envFile), 'token-ze-souboru');
  assert.equal(readApiToken({}, envFile), 'token-ze-souboru');
  assert.equal(readApiToken({}, resolve(process.cwd(), 'scripts/mcp/__fixtures__/neexistuje.env')), '');
});

registerTest('MCP: resolveApiPath povolí jen cesty Pipedrive API', () => {
  assert.deepEqual(resolveApiPath('/api/v2/deals/123'), { pathname: '/api/v2/deals/123', search: '' });
  assert.deepEqual(resolveApiPath('v1/dealFields?limit=500'), { pathname: '/v1/dealFields', search: 'limit=500' });

  assert.throws(() => resolveApiPath('https://api.pipedrive.com/v1/deals'), /jen cestu API/);
  assert.throws(() => resolveApiPath('/v1/../../etc/passwd'), /Nepovolená cesta/);
  assert.throws(() => resolveApiPath('/webhooks'), /musí začínat/);
  assert.throws(() => resolveApiPath(''), /Chybí parametr/);
});

registerTest('MCP: buildRequestUrl spojí query a zahodí api_token z URL', () => {
  const url = buildRequestUrl('https://api.pipedrive.com', '/v1/dealFields?start=0', {
    limit: 500,
    api_token: 'tajne',
    ids: [1, 2],
    prazdne: null,
  });

  assert.equal(url.origin + url.pathname, 'https://api.pipedrive.com/v1/dealFields');
  assert.equal(url.searchParams.get('start'), '0');
  assert.equal(url.searchParams.get('limit'), '500');
  assert.equal(url.searchParams.get('ids'), '1,2');
  assert.equal(url.searchParams.has('api_token'), false);
  assert.equal(url.searchParams.has('prazdne'), false);
});

registerTest('MCP: matchesFieldQuery hledá podle názvu, hashe i názvu volby', () => {
  const field = {
    id: 12586,
    key: '26e4a2f8dc44e49f369c468ccc816ad668b37d92',
    name: 'Eshop ID',
    field_type: 'varchar',
    options: [{ id: 419, label: 'E-shop B2C' }],
  };

  assert.equal(matchesFieldQuery(field, 'eshop id'), true);
  assert.equal(matchesFieldQuery(field, '26e4a2f8'), true);
  assert.equal(matchesFieldQuery(field, '12586'), true);
  assert.equal(matchesFieldQuery(field, 'b2c'), true);
  assert.equal(matchesFieldQuery(field, 'faktura'), false);
});

registerTest('MCP: truncateForResponse zkrátí velkou odpověď', () => {
  assert.equal(truncateForResponse('krátké', 100), 'krátké');

  const long = truncateForResponse('x'.repeat(50), 10);
  assert.equal(long.startsWith('x'.repeat(10)), true);
  assert.match(long, /odpověď zkrácena \(50 znaků\)/);
});

registerTest('MCP: nástroje volají Pipedrive read-only s hlavičkou x-api-token', async () => {
  const calls: Array<{ url: string; method?: string; token?: string }> = [];
  const fetchImpl = async (url: URL, init: { method?: string; headers: Record<string, string> }) => {
    calls.push({ url: url.toString(), method: init.method, token: init.headers['x-api-token'] });
    return new Response(
      JSON.stringify({
        success: true,
        data: [
          { id: 12586, key: '26e4a2f8', name: 'Eshop ID', field_type: 'varchar' },
          { id: 1, key: 'label', name: 'Label', field_type: 'enum', options: [{ id: 419, label: 'E-shop B2C' }] },
        ],
      }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    );
  };

  const tools = createTools({ apiBaseUrl: 'https://api.pipedrive.com', apiToken: 'test-token', fetchImpl });

  const fields = JSON.parse(await tools.pipedrive_find_field.run({ entity: 'deal', query: 'b2c' }));
  assert.equal(fields.total_fields, 2);
  assert.equal(fields.matches.length, 1);
  assert.equal(fields.matches[0].key, 'label');
  assert.equal(fields.matches[0].options[0].id, 419);

  await tools.pipedrive_search.run({ entity: 'products', term: 'DPD', exact_match: true, limit: 5 });

  assert.equal(calls.length, 2);
  assert.equal(calls[0].url, 'https://api.pipedrive.com/v1/dealFields?limit=500');
  assert.equal(calls[0].method, 'GET');
  assert.equal(calls[0].token, 'test-token');
  assert.match(calls[1].url, /^https:\/\/api\.pipedrive\.com\/api\/v2\/products\/search\?/);
  assert.match(calls[1].url, /term=DPD/);
  assert.match(calls[1].url, /exact_match=true/);

  await assert.rejects(() => tools.pipedrive_find_field.run({ entity: 'faktura', query: 'x' }), /Neznámá entita/);
});

registerTest('MCP: bez tokenu vrátí nástroj srozumitelnou chybu, ne pád serveru', async () => {
  const tools = createTools({
    apiBaseUrl: 'https://api.pipedrive.com',
    apiToken: '',
    fetchImpl: async () => {
      throw new Error('fetch se nemá volat bez tokenu');
    },
  });
  const handle = createRequestHandler(tools);

  const response = await handle({
    jsonrpc: '2.0',
    id: 7,
    method: 'tools/call',
    params: { name: 'pipedrive_get', arguments: { path: '/api/v2/deals' } },
  });

  assert.equal(response.result.isError, true);
  assert.match(response.result.content[0].text, /Chybí PIPEDRIVE_API_TOKEN/);
});

registerTest('MCP: handshake a tools/list odpovídají MCP protokolu', async () => {
  const handle = createRequestHandler(createTools({ apiBaseUrl: 'https://api.pipedrive.com', apiToken: 't' }));

  const init = await handle({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18' } });
  assert.equal(init.result.protocolVersion, '2025-06-18');
  assert.equal(init.result.serverInfo.name, 'pipedrive-api');

  const legacy = await handle({ jsonrpc: '2.0', id: 2, method: 'initialize', params: { protocolVersion: '1999-01-01' } });
  assert.equal(legacy.result.protocolVersion, '2025-06-18');

  const list = await handle({ jsonrpc: '2.0', id: 3, method: 'tools/list' });
  assert.deepEqual(list.result.tools.map((tool: { name: string }) => tool.name).sort(), [
    'pipedrive_find_field',
    'pipedrive_get',
    'pipedrive_search',
  ]);
  assert.equal(list.result.tools.every((tool: { inputSchema?: unknown }) => Boolean(tool.inputSchema)), true);

  const unknownMethod = await handle({ jsonrpc: '2.0', id: 4, method: 'resources/list' });
  assert.equal(unknownMethod.error.code, -32601);

  const unknownTool = await handle({ jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'pipedrive_delete' } });
  assert.equal(unknownTool.error.code, -32602);
});

registerTest('MCP: server běží přes stdio proti mock Pipedrive API', async () => {
  const requestLog: string[] = [];
  const api = createServer((req, res) => {
    requestLog.push(`${req.method} ${req.url} token=${req.headers['x-api-token']}`);
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ success: true, data: { id: 123, title: 'Objednávka VB-2026-0099' } }));
  });
  await new Promise<void>((listening) => api.listen(0, '127.0.0.1', listening));
  const { port } = api.address() as AddressInfo;

  const child = spawn('node', [resolve(process.cwd(), 'scripts/mcp/pipedrive-mcp-server.mjs')], {
    env: {
      ...process.env,
      PIPEDRIVE_API_TOKEN: 'stdio-token',
      PIPEDRIVE_API_BASE_URL: `http://127.0.0.1:${port}`,
    },
    stdio: ['pipe', 'pipe', 'pipe'],
  });

  const responses: Array<Record<string, any>> = [];
  let buffer = '';
  const twoResponses = new Promise<void>((received) => {
    child.stdout.on('data', (chunk) => {
      buffer += String(chunk);
      let newline = buffer.indexOf('\n');
      while (newline >= 0) {
        const line = buffer.slice(0, newline).trim();
        buffer = buffer.slice(newline + 1);
        if (line) responses.push(JSON.parse(line));
        if (responses.length === 2) received();
        newline = buffer.indexOf('\n');
      }
    });
  });

  try {
    child.stdin.write(
      `${JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18' } })}\n`,
    );
    child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' })}\n`);
    child.stdin.write(
      `${JSON.stringify({
        jsonrpc: '2.0',
        id: 2,
        method: 'tools/call',
        params: { name: 'pipedrive_get', arguments: { path: '/api/v2/deals/123' } },
      })}\n`,
    );

    await Promise.race([
      twoResponses,
      new Promise<void>((_, reject) => setTimeout(() => reject(new Error('MCP server neodpověděl do 10 s')), 10_000)),
    ]);
  } finally {
    child.stdin.end();
    child.kill();
    await new Promise<void>((closed) => api.close(() => closed()));
  }

  assert.equal(responses[0].result.serverInfo.name, 'pipedrive-api');
  assert.equal(responses[1].result.isError, undefined);
  assert.match(responses[1].result.content[0].text, /Objednávka VB-2026-0099/);
  assert.deepEqual(requestLog, ['GET /api/v2/deals/123 token=stdio-token']);
});

registerTest('MCP instalátor: ${workspaceFolder} se nahradí absolutní cestou', () => {
  const resolved = interpolateWorkspaceFolder(
    {
      command: 'node',
      args: ['${workspaceFolder}/scripts/mcp/pipedrive-mcp-server.mjs'],
      env: { PIPEDRIVE_API_TOKEN: '${env:PIPEDRIVE_API_TOKEN}' },
      cislo: 42,
    },
    '/Users/dan/vividbooks',
  );

  assert.deepEqual(resolved.args, ['/Users/dan/vividbooks/scripts/mcp/pipedrive-mcp-server.mjs']);
  assert.equal(resolved.env.PIPEDRIVE_API_TOKEN, '${env:PIPEDRIVE_API_TOKEN}');
  assert.equal(resolved.cislo, 42);
});

registerTest('MCP instalátor: merge zachová cizí servery a rozliší přidané/přepsané', () => {
  const merged = mergeMcpServers(
    { mcpServers: { supabase: { url: 'https://mcp.supabase.com/mcp' }, pipedrive: { url: 'https://stary/mcp' } } },
    { pipedrive: { url: 'https://mcp.pipedrive.ai/mcp' }, 'pipedrive-api': { type: 'stdio', command: 'node' } },
  );

  assert.equal(merged.config.mcpServers.supabase.url, 'https://mcp.supabase.com/mcp');
  assert.equal(merged.config.mcpServers.pipedrive.url, 'https://mcp.pipedrive.ai/mcp');
  assert.deepEqual(merged.added, ['pipedrive-api']);
  assert.deepEqual(merged.updated, ['pipedrive']);
  assert.deepEqual(merged.unchanged, []);
});

registerTest('MCP instalátor: deeplink nese base64 konfiguraci serveru', () => {
  const link = buildInstallLink('pipedrive', { url: 'https://mcp.pipedrive.ai/mcp' });

  assert.equal(link.startsWith('cursor://anysphere.cursor-deeplink/mcp/install?name=pipedrive&config='), true);
  const encoded = decodeURIComponent(link.split('config=')[1]);
  assert.deepEqual(JSON.parse(Buffer.from(encoded, 'base64').toString('utf8')), {
    url: 'https://mcp.pipedrive.ai/mcp',
  });
});

registerTest('MCP instalátor: zápis do ~/.cursor/mcp.json zálohuje a nepřepíše cizí servery', () => {
  const tmpHome = mkdtempSync(resolve(tmpdir(), 'vb-mcp-install-'));
  const globalConfigPath = resolve(tmpHome, '.cursor', 'mcp.json');
  mkdirSync(dirname(globalConfigPath), { recursive: true });
  writeFileSync(globalConfigPath, JSON.stringify({ mcpServers: { jiny: { url: 'https://priklad/mcp' } } }, null, 2));

  const preview = installGlobalMcp({ repoRoot: process.cwd(), globalConfigPath, dryRun: true });
  assert.deepEqual(preview.added.sort(), ['pipedrive', 'pipedrive-api']);
  assert.deepEqual(JSON.parse(readFileSync(globalConfigPath, 'utf8')).mcpServers, {
    jiny: { url: 'https://priklad/mcp' },
  });

  const written = installGlobalMcp({ repoRoot: process.cwd(), globalConfigPath });
  const result = JSON.parse(readFileSync(globalConfigPath, 'utf8'));

  assert.equal(result.mcpServers.jiny.url, 'https://priklad/mcp');
  assert.equal(result.mcpServers.pipedrive.url, 'https://mcp.pipedrive.ai/mcp');
  assert.equal(
    result.mcpServers['pipedrive-api'].args[0],
    resolve(process.cwd(), 'scripts/mcp/pipedrive-mcp-server.mjs'),
  );
  assert.equal(result.mcpServers['pipedrive-api'].args[0].includes('${workspaceFolder}'), false);
  assert.equal(JSON.parse(readFileSync(written.backupPath, 'utf8')).mcpServers.pipedrive, undefined);

  rmSync(tmpHome, { recursive: true, force: true });
});

/**
 * Zaseknuté spojení dřív uvěznilo účastnici na posledním kroku dotazníku: `fetch` bez
 * timeoutu se nikdy nevyřešil, tlačítko „dál“ zůstalo zablokované a certifikát nevznikl.
 */
registerTest('zaseknuté ukládání odpovědi neuvězní dotazník — vrátí chybu, ne věčné čekání', async () => {
  const originalFetch = Reflect.get(globalThis, 'fetch');
  const originalSetTimeout = globalThis.setTimeout;
  const args = { webinarId: 'matematika-2026', email: 'ucitelka@skola.cz', questionId: 'q1', value: 'A' };

  try {
    /** Timeout je 12 s — ať test neběží 12 s, necháme časovač doběhnout hned. */
    Reflect.set(globalThis, 'setTimeout', ((fn: () => void) =>
      originalSetTimeout(fn, 0)) as unknown as typeof setTimeout);

    /** Server, který nikdy neodpoví: přesně případ kolísavé Wi-Fi nebo proxy. */
    Reflect.set(globalThis, 'fetch', ((_url: string, init?: { signal?: AbortSignal }) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(new DOMException('The operation was aborted.', 'AbortError'));
        });
      })) as unknown as typeof fetch);

    /** Bez timeoutu by se níže uvedený `await` nikdy nevrátil — ať test selže, ne visí. */
    let guardTimer: ReturnType<typeof originalSetTimeout> | undefined;
    const guard = new Promise<never>((_resolve, reject) => {
      guardTimer = originalSetTimeout(
        () => reject(new Error('ukládání odpovědi zůstalo viset — chybí timeout')),
        3000,
      );
    });

    try {
      const stalled = await Promise.race([saveWebinarSurveyPartialAnswer(args), guard]);
      assert.equal(stalled.ok, false, 'zaseknuté spojení se musí vzdát, ne viset donekonečna');
    } finally {
      if (guardTimer) clearTimeout(guardTimer);
    }

    /** Výpadek sítě nesmí vyhodit výjimku — průvodce by ji vyhodnotil jako blokující chybu. */
    Reflect.set(globalThis, 'fetch', (() =>
      Promise.reject(new TypeError('Failed to fetch'))) as unknown as typeof fetch);

    const offline = await saveWebinarSurveyPartialAnswer(args);
    assert.equal(offline.ok, false);
  } finally {
    Reflect.set(globalThis, 'setTimeout', originalSetTimeout);
    if (originalFetch === undefined) {
      Reflect.deleteProperty(globalThis, 'fetch');
    } else {
      Reflect.set(globalThis, 'fetch', originalFetch);
    }
  }
});

/* ── DVPPTV: seriály nad katalogem a milník na webu (docs/dvpptv/STRATEGIE.md) ─────────── */
registerTest('dvpptv: kalkulačka milníku na webu počítá stejně jako server', () => {
  for (const n of [3, 10, 11, 25, 26, 50, 51, 90]) assert.equal(staffroomTargetFor(n), milestoneTargetForTeachers(n), `sbor ${n}`);
});

registerTest('dvpptv: seriál bere díly podle slugů v pořadí, chybějící přeskočí, s méně než 2 díly se neukáže', () => {
  const v = (slug: string, extra: Record<string, unknown> = {}) => ({ id: `id-${slug}`, slug, name: slug, thumbnail: '', youtubeUrl: '', topicIds: [], description: '', ...extra });
  const math = TV_SERIES.find((s) => s.id === 'mat-jak-na-to')!;
  const chem = TV_SERIES.find((s) => s.id === 'chemie-bez-strachu')!;
  const catalog = {
    rows: [
      { key: 'a', title: 'A', videos: [v(math.slugs[2], { durationMinutes: 90 }), v(math.slugs[0])] },
      { key: 'b', title: 'B', videos: [v(math.slugs[0]), v(chem.slugs[0])] },
    ],
    series: [],
  };
  const out = resolveTvSeries(catalog as never);
  const m = out.find((s) => s.id === 'mat-jak-na-to')!;
  assert.deepEqual(m.episodes.map((e) => e.slug), [math.slugs[0], math.slugs[2]]);
  assert.equal(m.hours, 3, '60 min (výchozí) + 90 min = 2,5 h → 3');
  assert.equal(out.some((s) => s.id === 'chemie-bez-strachu'), false, 'jeden díl = žádný seriál');
});

registerTest('dvpptv: řada z adminu přebije výchozí seriál stejného kanálu', () => {
  const v = (slug: string) => ({ id: `id-${slug}`, slug, name: slug, thumbnail: '', youtubeUrl: '', topicIds: [], description: '' });
  const math = TV_SERIES.find((s) => s.id === 'mat-jak-na-to')!;
  const catalog = {
    rows: [{ key: 'a', title: 'A', videos: math.slugs.map(v) }],
    series: [{ id: 'admin-1', title: 'Moje řada', description: 'x', subjects: ['Matematika'], videoIds: [`id-${math.slugs[1]}`, math.slugs[3]], hours: 8 }],
  };
  const out = resolveTvSeries(catalog as never);
  assert.deepEqual(out.filter((s) => s.channel === 'matematika').map((s) => s.id), ['admin-1']);
  assert.equal(out[0].hours, 8);
});

registerTest('dvpptv: doména dvpptv.cz (i s www) servíruje landing, ostatní ne', () => {
  assert.equal(isDvppTvHost('dvpptv.cz'), true);
  assert.equal(isDvppTvHost('www.DVPPTV.cz'), true);
  assert.equal(isDvppTvHost('dvppzdarma.cz'), false);
  assert.equal(isDvppTvHost('www.vividbooks.com'), false);
});

/* ── DVPP zdarma: milníky sborovny, přístup, škola z domény (docs/dvpp/FLOWS.md) ─────────── */
registerTest('dvpp: milník sborovny roste s velikostí sboru (4/8/12/16), neznámá velikost = 8', () => {
  assert.equal(milestoneTargetForTeachers(null), 8);
  assert.equal(milestoneTargetForTeachers(5), 4);
  assert.equal(milestoneTargetForTeachers(25), 8);
  assert.equal(milestoneTargetForTeachers(40), 12);
  assert.equal(milestoneTargetForTeachers(80), 16);
  assert.equal(estimateTeachersFromPupils(240), 20);
  assert.equal(estimateTeachersFromPupils(20), 3, 'malotřídka má aspoň 3 pedagogy');
});

registerTest('dvpp: freemail neprozradí školu, školní doména a web ano', () => {
  assert.equal(schoolDomainFromEmail('jana@seznam.cz'), '');
  assert.equal(schoolDomainFromEmail('Jana@ZSMilovice.cz'), 'zsmilovice.cz');
  assert.equal(domainFromWebOrEmail('https://www.zsmilovice.cz/kontakt'), 'zsmilovice.cz');
  assert.equal(domainFromWebOrEmail('reditel@gmail.com'), '');
});

registerTest('dvpp: sborovna se odemkne milníkem, při poklesu má 30 dní, pak vyprší; ředitelské odemknutí drží', () => {
  const now = new Date('2026-10-01T00:00:00Z');
  assert.deepEqual(
    recountStaffroom({ status: 'building', target: 8, confirmed: 8, graceUntil: null, now, pinned: false }),
    { status: 'unlocked', graceUntil: null, unlockedNow: true },
  );
  const grace = recountStaffroom({ status: 'unlocked', target: 8, confirmed: 7, graceUntil: null, now, pinned: false });
  assert.equal(grace.status, 'grace');
  assert.equal(grace.graceUntil, '2026-10-31T00:00:00.000Z');
  assert.equal(
    recountStaffroom({ status: 'grace', target: 8, confirmed: 7, graceUntil: '2026-10-31T00:00:00.000Z', now: new Date('2026-11-02T00:00:00Z'), pinned: false }).status,
    'expired',
  );
  assert.equal(recountStaffroom({ status: 'expired', target: 8, confirmed: 9, graceUntil: null, now, pinned: false }).status, 'unlocked');
  assert.equal(recountStaffroom({ status: 'unlocked', target: 8, confirmed: 0, graceUntil: null, now, pinned: true }).status, 'unlocked');
});

registerTest('dvpp: přístup — host nic, přihlášený 3 záznamy, sborovna/kolega/zákazník všechno', () => {
  const now = new Date('2026-10-01T00:00:00Z');
  const base = { loggedIn: true, staffroomStatus: null, referredConfirmed: 0, isCustomer: false, personalAccessUntil: null, now } as const;
  assert.equal(resolveAccessLevel({ ...base, loggedIn: false }), 'guest');
  assert.equal(resolveAccessLevel({ ...base }), 'starter');
  assert.equal(resolveAccessLevel({ ...base, staffroomStatus: 'grace' }), 'full');
  assert.equal(resolveAccessLevel({ ...base, referredConfirmed: 1 }), 'full');
  assert.equal(resolveAccessLevel({ ...base, isCustomer: true }), 'full');
});

registerTest('dvpp: školní kód bez zaměnitelných znaků, normalizace vstupu, role vedení školy', () => {
  assert.match(staffroomCodeFromRandom(new Uint8Array([0, 1, 2, 3, 4, 5])), /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/);
  assert.equal(normalizeStaffroomCode(' k7px-4m '), 'K7PX4M');
  assert.equal(isDirectorPosition('Ředitel/ka školy'), true);
  assert.equal(isDirectorPosition('Deputy director'), true);
  assert.equal(isDirectorPosition('Učitel/ka na ZŠ'), false);
});

registerTest('dvpp: stav školy z počtu kontaktů a typ učitele z kvízu', () => {
  assert.equal(schoolStatusFrom({ isCustomer: false, staffroomStatus: null, activeContacts: 2, everHadContacts: true }), 'trace');
  assert.equal(schoolStatusFrom({ isCustomer: false, staffroomStatus: null, activeContacts: 0, everHadContacts: true }), 'lost');
  assert.equal(schoolStatusFrom({ isCustomer: false, staffroomStatus: 'unlocked', activeContacts: 9, everHadContacts: true }), 'staffroom');
  assert.equal(teacherTypeFromAnswers({ style: 'objevovani', subjects: ['fyzika'] }), 'badatel');
  assert.equal(teacherTypeFromAnswers({ style: 'planovani', pain_point: 'svp' }), 'architekt');
});

registerTest('dvpp: kapitoly z textu „mm:ss Název“, řazení, neplatné řádky ven, aktuální kapitola', () => {
  const ch = parseChapters('12:30 Praktická část\n0:00 Úvod\nblbost\n1:02:05 - Otázky\n');
  assert.deepEqual(ch.map((c) => c.t), [0, 750, 3725]);
  assert.equal(ch[2].title, 'Otázky');
  assert.equal(formatTime(3725), '1:02:05');
  assert.equal(formatTime(750), '12:30');
  assert.equal(currentChapterIndex(ch, 800), 1);
  assert.equal(currentChapterIndex(ch, -1), -1);
});

registerTest('dvpp: digest vybere záznamy z posledních 7 dní, jinak první z katalogu; subject podle prvního', () => {
  const now = new Date('2026-09-05T08:00:00Z');
  const vids = [
    { id: 'a', name: 'Starý', slug: 'a', addedAt: '2026-06-01T00:00:00Z' },
    { id: 'b', name: 'Nový zlomky', slug: 'b', addedAt: '2026-09-03T00:00:00Z' },
    { id: 'c', name: 'Bez data', slug: 'c' },
  ];
  assert.deepEqual(pickNewVideos(vids, 7, now).map((v) => v.id), ['b']);
  assert.deepEqual(pickNewVideos([vids[0], vids[2]], 7, now, 1).map((v) => v.id), ['a']);
  assert.equal(digestSubject([vids[1]], '5. 9.'), 'Nové v knihovně: Nový zlomky');
  assert.match(digestSubject([], '5. 9.'), /co je nového/);
});

registerTest('dvpp: ředitel ověřený doménou jen ze školní domény z rejstříku; maskování e-mailu', () => {
  assert.equal(directorTrustedByDomain('reditel@zsmilovice.cz', 'zsmilovice.cz'), true);
  assert.equal(directorTrustedByDomain('reditel@zsmilovice.cz', 'www.zsmilovice.cz'), true);
  assert.equal(directorTrustedByDomain('reditel@gmail.com', 'gmail.com'), false, 'freemail nikdy');
  assert.equal(directorTrustedByDomain('reditel@zsjina.cz', 'zsmilovice.cz'), false);
  assert.equal(directorTrustedByDomain('reditel@zsmilovice.cz', null), false);
  assert.equal(maskEmail('reditel@zsmilovice.cz'), 're***@zsmilovice.cz');
});

registerTest('dvpp: dedupeVideosByName sloučí duplicitní CMS záznamy, přednost má ten s datem vysílání', () => {
  const dup = [
    { id: 'w1', name: 'Jak na zlomky a desetinná čísla' },
    { id: 'w2', name: 'Webinář:  Jak na zlomky a desetinná  čísla', airedAt: '2026-04-07' },
    { id: 'x', name: 'Fyzika do hloubky' },
    { id: 'y', name: 'Vividbooks Fyzika do hloubky' },
  ];
  assert.deepEqual(dedupeVideosByName(dup).map((v) => v.id), ['w2', 'x', 'y']);
  assert.deepEqual(dedupeVideosByName([{ id: 'a', name: 'A' }, { id: 'b', name: 'a' }]).map((v) => v.id), ['a']);
});

/* ── Studentský program: fakulty, univerzitní e-maily, konec studia ─────────── */

registerTest('studentský program: seznam fakult má 9 pedagogických fakult a unikátní id', () => {
  assert.equal(STUDENT_PROGRAM_PEDF_COUNT, 9);
  const ids = STUDENT_PROGRAM_FACULTIES.map((f) => f.id);
  assert.equal(new Set(ids).size, ids.length, 'id fakult musí být unikátní');
  for (const f of STUDENT_PROGRAM_FACULTIES) {
    assert.match(f.ico, /^\d{8}$/, `${f.id}: IČO musí mít 8 číslic`);
    assert.ok(f.emailDomains.length > 0, `${f.id}: chybí doména`);
  }
});

registerTest('studentský program: univerzitní e-mail se pozná i na subdoméně, pedagogická fakulta je první', () => {
  const uk = matchUniversityEmail('jan.novak@student.pedf.cuni.cz');
  assert.ok(uk);
  assert.equal(uk.universityShort, 'UK');
  assert.equal(uk.faculties[0].id, 'uk-pedf');
  assert.ok(uk.faculties.some((f) => f.id === 'uk-mff'));

  const mu = matchUniversityEmail('123456@mail.muni.cz');
  assert.ok(mu);
  assert.equal(mu.faculties[0].kind, 'pedf');

  const zcu = matchUniversityEmail('SOVA@students.zcu.cz');
  assert.ok(zcu);
  assert.equal(zcu.faculties[0].id, 'zcu-fpe');
});

registerTest('studentský program: soukromé a cizí domény univerzitní nejsou', () => {
  assert.equal(matchUniversityEmail('někdo@gmail.com'), null);
  assert.equal(matchUniversityEmail('ucitel@zsnovak.cz'), null);
  assert.equal(matchUniversityEmail('bezzavinace'), null);
  /** Podobná doména nesmí projít jen kvůli koncovce. */
  assert.equal(matchUniversityEmail('x@notcuni.cz'), null);
});

registerTest('studentský program: konec studia → poslední den měsíce a přístup +6 měsíců', () => {
  assert.equal(graduationMonthToDate('2027-06'), '2027-06-30');
  assert.equal(graduationMonthToDate('2028-02'), '2028-02-29');
  assert.equal(graduationMonthToDate('2027-13'), null);
  assert.equal(graduationMonthToDate('nesmysl'), null);
  assert.equal(accessValidUntilFromGraduation('2027-06-30'), '2027-12-30');
  assert.equal(accessValidUntilFromGraduation('2027-08-31'), '2028-02-29');
  assert.equal(accessValidUntilFromGraduation('2027-12-31'), '2028-06-30');
});

registerTest('studentský program: založení přes Kabinet posílá jméno, fakultu a roční období bez kódu', () => {
  const body = studentAccessRequest(
    { university_email: ' Jana.Nova@MUNI.cz ', personal_email: 'jana@seznam.cz', first_name: 'Jana', last_name: 'Nová', teacher_code: 'ABC123' },
    'Pedagogická fakulta',
    '2026-09-27',
    12,
  );
  assert.deepEqual(body, {
    universityEmail: 'jana.nova@muni.cz',
    personalEmail: 'jana@seznam.cz',
    firstName: 'Jana',
    lastName: 'Nová',
    faculty: 'Pedagogická fakulta',
    startsOn: '2026-09-27',
    endsOn: '2027-09-27',
  });
});

registerTest('studentský program: obnova posílá kód studenta a navazuje na současný konec', () => {
  const s = { university_email: 'a@muni.cz', teacher_code: 'ABC123', codes_valid_until: '2027-09-27' };
  assert.equal(renewalStartsOn(s, '2027-09-01'), '2027-09-27');
  assert.equal(renewalStartsOn(s, '2027-10-05'), '2027-10-05');
  assert.equal(renewalStartsOn({ codes_valid_until: null, access_valid_until: null }, '2027-10-05'), '2027-10-05');
  const body = studentAccessRequest(s, null, '2027-09-27', 12, true);
  assert.equal(body.teacherCode, 'ABC123');
  assert.equal(body.endsOn, '2028-09-27');
  assert.equal(studentAccessRequest(s, null, '2027-09-27', 12).teacherCode, undefined);
  assert.equal(addMonthsIsoDay('2027-01-31', 1), '2027-02-28');
});

registerTest('studentský program: odpověď Kabinetu je úspěch jen s kódem a koncem licence', () => {
  const ok = interpretStudentAccess(200, { ok: true, action: 'created', teacherCode: 'abc123', studentCode: 'zzz999', endsOn: '2027-09-27' }, '');
  assert.deepEqual(ok, { ok: true, action: 'created', teacherCode: 'ABC123', studentCode: 'ZZZ999', endsOn: '2027-09-27' });
  const existing = interpretStudentAccess(200, { ok: true, action: 'existing', teacherCode: 'ABC123', studentCode: null, endsOn: '2027-09-27' }, '');
  assert.equal(existing.ok && existing.action, 'existing');
  const conflict = interpretStudentAccess(409, { ok: false, error: 'Starý systém vrátil cizí školu.', code: 'legacy_school_exists' }, '');
  assert.equal(conflict.ok, false);
  assert.ok(!conflict.ok && conflict.reason.includes('legacy_school_exists'));
  assert.equal(interpretStudentAccess(200, { ok: true, teacherCode: 'ABC123' }, '').ok, false);
  const net = interpretStudentAccess(0, null, 'timeout');
  assert.ok(!net.ok && net.reason.startsWith('síť'));
});

registerTest('studentský program: e-mail ukazuje jen učitelský kód', () => {
  const html = teacherCodeEmailBlock('ABC<1>');
  assert.ok(html.includes('ABC&lt;1&gt;'));
  assert.ok(!/žák/i.test(html));
});

registerTest('měření studentů: web i Kabinet, univerzita z fakulty nebo domény, trychtýř a pořadí', () => {
  const usage = (activeDays: number, activeDays30: number, pupilDays = 0, subjects: string[] = []) => ({
    firstOn: '2026-09-01', lastOn: '2026-09-20', activeDays, activeDays30, pupilDays, subjects,
    actions: { library_lesson_opened: 4, lesson_presented: 1 }, actions30: {},
  });
  const m = buildStudentMeasurement({
    today: '2026-09-27',
    now: '2026-09-27T12:00:00Z',
    faculties: [
      { id: 'mu-pdf', university: 'Masarykova univerzita', university_short: 'MU', faculty_short: 'PdF MU', kind: 'pedf', estimated_students: 100 },
      { id: 'uk-pedf', university: 'Univerzita Karlova', university_short: 'UK', faculty_short: 'PedF UK', kind: 'pedf', estimated_students: 200 },
    ],
    webStudents: [
      { id: 'w1', status: 'active', faculty_id: 'mu-pdf', university_email: 'a@gmail.com', teacher_code: 'AAA111', created_at: '2026-09-20', verified_at: '2026-09-20', renewal_count: 1 },
      { id: 'w2', status: 'pending', faculty_id: 'uk-pedf', university_email: 'b@cuni.cz', teacher_code: null },
    ],
    kabinet: [
      { teacherCode: 'AAA111', email: 'a@gmail.com', name: 'Student univerzity: A', createdAt: '2026-09-20', accessUntil: '2027-09-20', usage: usage(6, 2, 1, ['Fyzika', '6-rocnik-1-dil']) },
      { teacherCode: 'BBB222', email: '123@muni.cz', name: 'Student univerzity: Bára B', createdAt: '2025-10-01', accessUntil: '2026-10-01', usage: usage(1, 0, 0, ['Matematika (2. stupeň)']) },
      { teacherCode: 'CCC333', email: 'x@cuni.cz', name: 'Student univerzity: C', createdAt: '2026-01-10', accessUntil: '2027-01-10', usage: null },
      { teacherCode: 'DDD444', email: 'x@gmail.com', name: 'Student univerzity: D', createdAt: '2026-01-10', accessUntil: '2025-01-10', usage: null },
    ],
  });
  assert.deepEqual(m.sources, { web: 2, kabinet: 4, matched: 1 });
  assert.equal(m.totals.withAccess, 4);
  assert.equal(m.totals.accessActive, 3);
  assert.equal(m.totals.activated, 2);
  assert.equal(m.totals.active30, 1);
  assert.equal(m.totals.regular, 1);
  assert.equal(m.totals.withPupils, 1);
  assert.equal(m.totals.pending, 1);
  assert.equal(m.totals.renewed, 1);
  const mu = m.universities.find((u) => u.key === 'MU')!;
  assert.equal(mu.withAccess, 2, 'w1 podle fakulty, BBB222 podle domény muni.cz');
  assert.equal(mu.activationRate, 100);
  assert.equal(mu.active30Rate, 50);
  assert.equal(mu.penetration, 2);
  assert.equal(m.universities[0].key, 'MU', 'první je univerzita s nejvíc aktivními za 30 dní');
  const uk = m.universities.find((u) => u.key === 'UK')!;
  assert.equal(uk.pending, 1);
  assert.equal(uk.withAccess, 1);
  assert.equal(m.universities.find((u) => u.key === '_none')!.withAccess, 1);
  assert.deepEqual(m.subjects.map((s) => s.subject).sort(), ['Fyzika', 'Matematika']);
  assert.equal(m.topStudents[0].name, 'A');
  assert.equal(m.topStudents[1].name, 'Bára B');
  assert.equal(m.neverActivated.count, 2);
  assert.equal(m.months.length, 12);
  assert.equal(m.months[11].month, '2026-09');
  assert.equal(m.months[11].newAccess, 1);
  assert.equal(m.months[11].activated, 2);
});

registerTest('měření studentů: bez Kabinetu nespadne a předměty se čtou i ze slugů knih', () => {
  const m = buildStudentMeasurement({ today: '2026-09-27', faculties: [], webStudents: [], kabinet: null, kabinetError: 'HTTP 502' });
  assert.equal(m.kabinetOk, false);
  assert.equal(m.totals.withAccess, 0);
  assert.equal(normalizeSubject('prvouka-1-rocnik-1-dil'), 'Prvouka');
  assert.equal(normalizeSubject('Matematika (1. stupeň)'), 'Matematika');
  assert.equal(normalizeSubject('Český jazyk'), 'Český jazyk');
  assert.equal(normalizeSubject('6-rocnik-1-dil'), null);
});

registerTest('denní přehled studentů: registrace a aktivace po fakultách, importy se nepočítají jako registrace', () => {
  const since = '2026-09-29T07:00:00Z';
  const t = buildDailyFacultyTable(
    [
      { status: 'active', faculty_id: 'mu-pdf', university_email: 'a@muni.cz', created_at: '2026-09-29T09:00:00Z', verified_at: '2026-09-29T09:05:00Z', source: 'web-studenti', utm: { f: 'mu-pdf' } },
      { status: 'pending', faculty_id: 'mu-pdf', university_email: 'b@muni.cz', created_at: '2026-09-29T10:00:00Z', source: 'web-studenti', utm: {} },
      { status: 'active', faculty_id: null, university_email: 'c@natur.cuni.cz', created_at: '2026-09-28T09:00:00Z', verified_at: '2026-09-29T08:00:00Z', source: 'import-kabinet', utm: { campaign: 'aktivace' } },
      { status: 'pending', faculty_id: null, university_email: 'd@cuni.cz', created_at: '2026-09-29T09:00:00Z', source: 'import-kabinet' },
      { status: 'active', faculty_id: 'mu-pdf', university_email: 'e@muni.cz', created_at: '2026-09-01T09:00:00Z', verified_at: '2026-09-01T09:00:00Z', source: 'web-studenti' },
    ],
    [{ id: 'mu-pdf', faculty_short: 'PdF MU', university_short: 'MU' }],
    since,
  );
  assert.deepEqual(t.total, { key: '_total', label: 'Celkem', registered: 2, viaFacultyLink: 1, activated: 2, activeTotal: 3 });
  assert.equal(t.rows[0].label, 'PdF MU');
  assert.equal(t.rows[0].registered, 2);
  assert.equal(t.rows[0].activated, 1);
  assert.equal(t.rows[1].label, 'UK (fakulta neuvedena)');
  assert.equal(t.rows[1].activated, 1);
  assert.equal(t.rows[1].registered, 0);
  assert.equal(t.rows.length, 2, 'řádek bez registrace i aktivace se nevypisuje');
});

registerTest('studentský program: staré adresy /studenti vedou na novou microsite, ne na starý web', () => {
  const cs = resolveWebflowLegacyRedirect('/cs/studenti');
  assert.equal(cs.kind, 'internal');
  assert.equal(cs.kind === 'internal' && cs.target, '/studenti');
  const thanks = resolveWebflowLegacyRedirect('/cs/studenti-ucitelstvi/dekujeme');
  assert.equal(thanks.kind, 'internal');
  assert.equal(thanks.kind === 'internal' && thanks.target, '/studenti');
  const direct = resolveWebflowLegacyRedirect('/studenti');
  assert.notEqual(direct.kind, 'external', '/studenti je nová stránka webu, nesmí přesměrovat na old.vividbooks.com');
});

registerTest('parseSchoolBundleLineQuantity reads n× from name or explicit quantity', () => {
  assert.equal(parseSchoolBundleLineQuantity({ name: '2× Fyzika PS' }), 2);
  assert.equal(parseSchoolBundleLineQuantity({ name: '10x Chemie' }), 10);
  assert.equal(parseSchoolBundleLineQuantity({ name: 'Fyzika PS' }), 1);
  assert.equal(parseSchoolBundleLineQuantity({ name: '3× Matematika', quantity: 5 }), 5);
  assert.equal(parseSchoolBundleLineQuantity({}), 1);
});

registerTest('mapSchoolInquiryToPipedriveOrderItems maps catalog products and skips empty', () => {
  const catalog = new Map<string, unknown>([
    ['prod-fyzika', { id: 'prod-fyzika', price: '199,-' }],
    ['prod-chemie', { id: 'prod-chemie', priceAmount: 149 }],
  ]);

  assert.deepEqual(
    mapSchoolInquiryToPipedriveOrderItems(null, catalog),
    [],
  );
  assert.deepEqual(
    mapSchoolInquiryToPipedriveOrderItems({ workbooks: { items: [] } }, catalog),
    [],
  );

  const lines = mapSchoolInquiryToPipedriveOrderItems(
    {
      workbooks: {
        items: [
          { id: 'prod-fyzika', name: 'Fyzika PS', price: '199,-', quantity: 3 },
          { id: 'prod-chemie', name: 'Chemie PS', quantity: 1 },
          { id: 'prod-fyzika', name: 'skip', quantity: 0 },
          { name: 'bez id', quantity: 2 },
        ],
      },
    },
    catalog,
  );
  assert.deepEqual(lines, [
    { product_id: 'prod-fyzika', quantity: 3, unit_price: 19900 },
    { product_id: 'prod-chemie', quantity: 1, unit_price: 14900 },
  ]);
});

registerTest('mapSchoolInquiryToPipedriveOrderItems expands bundle lines with set qty × inner qty', () => {
  const catalog = {
    'prod-fyzika': { id: 'prod-fyzika', price: '120,-' },
    'prod-chemie': { id: 'prod-chemie', price: '80,-' },
  };

  const lines = mapSchoolInquiryToPipedriveOrderItems(
    {
      workbooks: {
        items: [
          { id: 'bundle:pack-10plus1', name: 'Balíček 10+1', price: '1000,-', quantity: 2, bundleId: 'pack-10plus1' },
        ],
        bundles: [
          {
            bundleId: 'pack-10plus1',
            quantity: 2,
            lines: [
              { id: 'prod-fyzika', name: '11× Fyzika PS' },
              { id: 'prod-chemie', name: 'Chemie PS' },
              { id: 'subject:Fyzika', name: 'Fyzika' },
            ],
          },
        ],
      },
    },
    catalog,
  );

  assert.deepEqual(lines, [
    { product_id: 'prod-fyzika', quantity: 22, unit_price: 12000 },
    { product_id: 'prod-chemie', quantity: 2, unit_price: 8000 },
  ]);
});

registerTest('mapSchoolInquiryToPipedriveOrderItems keeps catalog item next to expanded bundle', () => {
  const catalog = new Map<string, unknown>([
    ['solo', { id: 'solo', price: '50,-' }],
    ['in-pack', { id: 'in-pack', price: '90,-' }],
  ]);
  const lines = mapSchoolInquiryToPipedriveOrderItems(
    {
      workbooks: {
        items: [
          { id: 'solo', name: 'Samostatný sešit', price: '50,-', quantity: 4 },
          { id: 'bundle:abc', name: 'Sada', quantity: 1 },
        ],
        bundles: [
          {
            bundleId: 'abc',
            lines: [{ id: 'in-pack', name: 'Sešit v sadě' }],
          },
        ],
      },
      shipping: { method: 'ppl', price: 9900, pickupPointName: 'Z-Point Praha' },
    },
    catalog,
  );
  assert.deepEqual(lines, [
    { product_id: 'solo', quantity: 4, unit_price: 5000 },
    { product_id: 'in-pack', quantity: 1, unit_price: 9000 },
  ]);
  assert.equal(schoolInquiryShippingMethod({ shipping: { method: 'ppl', price: 9900 } }), 'ppl');
  assert.equal(schoolInquiryShippingPriceHaler({ shipping: { method: 'ppl', price: 9900 } }), 9900);
  assert.equal(
    schoolInquiryPickupPointName({ shipping: { method: 'zasilkovna', pickupPointName: 'Z-Point Praha' } }),
    'Z-Point Praha',
  );
  assert.equal(schoolInquiryShippingMethod({}), '');
});

registerTest('párování záznamu nepřeskočí číslo v názvu (1. vs 2. stupeň)', () => {
  /**
   * Regrese ze 4. 9. 2026: účastníkům webináře „…na 1. stupni?“ odešel follow-up s odkazem
   * na záznam „…na 2. stupni?“. Původní heuristika porovnávala jen prvních 70 % názvu
   * a jediná odlišná číslice ležela až za tou hranicí. Záznam 1. stupně tou dobou ještě
   * neexistoval, takže se párovalo právě přes název.
   */
  const druhyStupen = {
    id: 'jak-nadchnout-zaky-pro-matematiku-na-2-stupni-2026',
    slug: 'jak-nadchnout-zaky-pro-matematiku-na-2-stupni',
    name: 'Jak nadchnout žáky pro matematiku na 2. stupni?',
  };
  const prvniStupen = {
    id: 'jak-nadchnout-zaky-pro-matematiku-na-1-stupni-2026',
    slug: 'jak-nadchnout-zaky-pro-matematiku-na-1-stupni',
    name: 'Jak nadchnout žáky pro matematiku na 1. stupni?',
  };
  const webinar1 = {
    id: 'jak-nadchnout-zaky-pro-matematiku-na-1-stupni-2026',
    slug: 'jak-nadchnout-zaky-pro-matematiku-na-1-stupni',
    title: 'Jak nadchnout žáky pro matematiku na 1. stupni?',
  };

  /** Dokud záznam 1. stupně neexistuje, nesmí se sáhnout po 2. stupni. */
  assert.equal(matchDvppVideoForWebinar(webinar1, [druhyStupen]), null);

  /** Jakmile záznam existuje, rozhodne přesná shoda slugu. */
  assert.equal(
    matchDvppVideoForWebinar(webinar1, [druhyStupen, prvniStupen])?.id,
    'jak-nadchnout-zaky-pro-matematiku-na-1-stupni-2026',
  );

  /** Krátký název se nesmí schovat do delšího cizího — fyzika není matematika. */
  assert.equal(
    matchDvppVideoForWebinar(
      { id: 'fyzika-2026', slug: 'jak-nadchnout-zaky-pro-fyziku', title: 'Jak nadchnout žáky pro fyziku?' },
      [druhyStupen],
    ),
    null,
  );

  /** Ročníky taky ne: 7. ročník není 8. ročník. */
  assert.equal(
    matchDvppVideoForWebinar(
      { id: 'w8', slug: 'vividbooks-matematika-8-rocnik', title: 'Vividbooks matematika pro 8. ročník' },
      [{ id: 'v7', slug: 'vividbooks-matematika-7-rocniku', name: 'Vividbooks matematika 7. ročníku' }],
    ),
    null,
  );
});

registerTest('párování záznamu vybere nejpodobnější název, při remíze radši nic', () => {
  /** Dřív vyhrál první v pořadí — fyzikový webinář se pároval na chemii. */
  const videos = [
    { id: 'chemie', slug: 'jak-rozmluvit-zaky-v-chemii', name: 'Jak rozmluvit žáky v chemii' },
    { id: 'fyzika', slug: 'jak-rozmluvi-zaky-ve-fyzice', name: 'Jak rozmluvit žáky ve fyzice' },
  ];
  assert.equal(
    matchDvppVideoForWebinar(
      { id: 'w', slug: 'jak-rozmluvit-zaky-ve-fyzice', title: 'Jak rozmluvit žáky  ve fyzice' },
      videos,
    )?.id,
    'fyzika',
  );

  /** Dva stejně dobré názvy = nejednoznačné, takže žádný odkaz (volající použije webinar.id). */
  assert.equal(
    matchDvppVideoForWebinar(
      { id: 'w', slug: 'uplne-jiny-slug', title: 'Jak na projektovou výuku' },
      [
        { id: 'a', slug: 'a', name: 'Jak na projektovou výuku' },
        { id: 'b', slug: 'b', name: 'Jak na projektovou výuku' },
      ],
    ),
    null,
  );

  /** Volnější varianty názvu se dál párují — zpřísnění se nesmí dotknout běžného provozu. */
  assert.equal(
    matchDvppVideoForWebinar(
      { id: 'w', slug: 'stredobod-interaktivni-vyuky', title: 'Středobod interaktivní výuky' },
      [{ id: 'v', slug: 'webinar-stredobod-interaktivni-vyuky', name: 'Webinář: Středobod interaktivní výuky' }],
    )?.id,
    'v',
  );
});

registerTest('párování záznamu nepřeskočí předmět v názvu (prvouka není chemie)', () => {
  /**
   * Regrese z 16.–18. 9. 2026: „Jak nadchnout žáky pro prvouku?“ a „…pro chemii?“ se párovaly
   * na záznam fyziky. Jediné odlišné slovo je poslední, tedy za 70% hranicí prefixu, a čísla
   * v názvech nejsou — obě pojistky z minulé regrese mlčely. Uložení v adminu pak záznam
   * fyziky přepsalo prvoukou a o dva dny později chemií; tři rozesílky ukazovaly na jedno id.
   */
  const fyzika = {
    id: 'jak-nadchnout-zaky-pro-fyziku-2026',
    slug: 'jak-nadchnout-zaky-pro-fyziku',
    name: 'Jak nadchnout žáky pro fyziku?',
  };
  const prvouka = {
    id: 'jak-nadchnout-zaky-pro-prvouku-2026',
    slug: 'jak-nadchnout-zaky-pro-prvouku',
    title: 'Jak nadchnout žáky pro prvouku?',
  };
  const chemie = {
    id: 'jak-nadchnout-zaky-pro-chemii-2026',
    slug: 'jak-nadchnout-zaky-pro-chemii',
    title: 'Jak nadchnout žáky pro chemii?',
  };

  assert.equal(matchDvppVideoForWebinar(prvouka, [fyzika]), null);
  assert.equal(matchDvppVideoForWebinar(chemie, [fyzika]), null);

  /** Pět webinářů „Jak nadchnout žáky pro …“ se navzájem nikdy nespáruje. */
  const rada = [
    { id: 'p', slug: 'p', name: 'Jak nadchnout žáky pro prvouku?' },
    { id: 'c', slug: 'c', name: 'Jak nadchnout žáky pro chemii?' },
    { id: 'f', slug: 'f', name: 'Jak nadchnout žáky pro fyziku?' },
    { id: 'm1', slug: 'm1', name: 'Jak nadchnout žáky pro matematiku na 1. stupni?' },
    { id: 'm2', slug: 'm2', name: 'Jak nadchnout žáky pro matematiku na 2. stupni?' },
  ];
  for (const w of rada) {
    const cizi = rada.filter((v) => v.id !== w.id);
    assert.equal(matchDvppVideoForWebinar({ id: `w-${w.id}`, slug: `w-${w.id}`, title: w.name }, cizi), null, w.name);
  }

  /** Delší název se slovy navíc a jiné skloňování se párují dál — přesně tak vypadají starší záznamy. */
  assert.equal(
    matchDvppVideoForWebinar(
      { id: 'w', slug: 'uvod-do-vividbooks-v-listopadu', title: 'Úvod do Vividbooks v listopadu' },
      [{ id: 'v', slug: 'uvod-do-vividbooks', name: 'Úvod do Vividbooks' }],
    )?.id,
    'v',
  );
  assert.equal(
    matchDvppVideoForWebinar(
      { id: 'w', slug: 'w', title: 'Jednoduchá tvorba interaktivních materiálů s Vividboardem' },
      [{ id: 'v', slug: 'v', name: 'Jednoduchá tvorba interaktivních materiálů s nástrojem Vividboard' }],
    )?.id,
    'v',
  );
  assert.equal(
    matchDvppVideoForWebinar(
      { id: 'w', slug: 'w', title: '🥳 👨🏻‍🏫 Představení Vividbooks matematiky – 7. ročník' },
      [{ id: 'v', slug: 'v', name: 'Vividbooks matematika 7. ročníku' }],
    )?.id,
    'v',
  );

  /** Stejná slova v jiném pořadí nebo s jinou interpunkcí se párují dál. */
  assert.equal(
    matchDvppVideoForWebinar(
      { id: 'w', slug: 'jiny-slug', title: 'Jak nadchnout žáky pro fyziku?' },
      [{ id: 'v', slug: 'v', name: 'Záznam webináře: Jak nadchnout žáky pro fyziku' }],
    )?.id,
    'v',
  );
});

registerTest('párování záznamu: id má přednost před slugem, který mohl admin přepsat', () => {
  /**
   * Přesně stav katalogu 18. 9. 2026: záznam s id fyziky nesl po dvou přepsáních slug i název
   * chemie. Webinář fyziky má dostat svůj záznam podle id, webinář chemie nesmí dostat cizí
   * záznam jen proto, že na něm zůstal jeho slug — dostane ho jen tehdy, když se id shoduje.
   */
  const prepsany = {
    id: 'jak-nadchnout-zaky-pro-fyziku-2026',
    slug: 'jak-nadchnout-zaky-pro-chemii',
    name: 'Jak nadchnout žáky pro chemii?',
  };
  const fyzika = {
    id: 'jak-nadchnout-zaky-pro-fyziku-2026',
    slug: 'jak-nadchnout-zaky-pro-fyziku',
    title: 'Jak nadchnout žáky pro fyziku?',
  };
  assert.equal(matchDvppVideoForWebinar(fyzika, [prepsany])?.id, 'jak-nadchnout-zaky-pro-fyziku-2026');

  /** Slug je pořád platná druhá cesta — starší záznamy z Webflow mají vlastní id. */
  assert.equal(
    matchDvppVideoForWebinar(
      { id: 'webinar-1700000000000', slug: 'stredobod-interaktivni-vyuky', title: 'Středobod interaktivní výuky' },
      [{ id: '67d07ca261377ed42f76ea12', slug: 'stredobod-interaktivni-vyuky', name: 'Středobod' }],
    )?.id,
    '67d07ca261377ed42f76ea12',
  );
});

registerTest('mapSchoolInquiryToPipedriveOrderItems: cena z katalogu přebíjí cenu z formuláře', () => {
  const catalog = new Map<string, unknown>([['ps-mat-6-1', { id: 'ps-mat-6-1', price: '125,-' }]]);
  assert.deepEqual(
    mapSchoolInquiryToPipedriveOrderItems(
      { workbooks: { items: [{ id: 'ps-mat-6-1', name: 'MAT 6 – 1. díl', price: '1,-', quantity: 58 }] } },
      catalog,
    ),
    [{ product_id: 'ps-mat-6-1', quantity: 58, unit_price: 12500 }],
  );
  // Položka mimo katalog spadne zpět na cenu z formuláře.
  assert.deepEqual(
    mapSchoolInquiryToPipedriveOrderItems(
      { workbooks: { items: [{ id: 'mimo-katalog', name: 'Neznámý', price: '90 Kč', quantity: 2 }] } },
      catalog,
    ),
    [{ product_id: 'mimo-katalog', quantity: 2, unit_price: 9000 }],
  );
});

registerTest('orderDeliveryColumnsFromShipping: jiná doručovací adresa z pokladny → orders.delivery_*', () => {
  // Přepínač zapnutý → adresa se uloží (ořezaná), prázdný příjemce = null.
  assert.deepEqual(
    orderDeliveryColumnsFromShipping({
      differentAddress: true,
      deliveryAddress: {
        recipientName: '  Kateřina Kupková, ZŠ a MŠ Ostrava-Výškovice ',
        street: ' Šeříková 682/33 ',
        city: 'Ostrava-Výškovice',
        zip: '70030',
      },
    }),
    {
      delivery_recipient_name: 'Kateřina Kupková, ZŠ a MŠ Ostrava-Výškovice',
      delivery_street: 'Šeříková 682/33',
      delivery_city: 'Ostrava-Výškovice',
      delivery_zip: '70030',
    },
  );
  assert.equal(
    orderDeliveryColumnsFromShipping({ differentAddress: true, deliveryAddress: { recipientName: '', street: 'Ul. 1', city: '', zip: '' } })
      .delivery_recipient_name,
    null,
  );
  // Přepínač vypnutý (nebo bez ulice) → samé null = doručit na fakturační adresu.
  const empty = { delivery_recipient_name: null, delivery_street: null, delivery_city: null, delivery_zip: null };
  assert.deepEqual(orderDeliveryColumnsFromShipping({ differentAddress: false, deliveryAddress: { street: 'Ul. 1' } }), empty);
  assert.deepEqual(orderDeliveryColumnsFromShipping({ differentAddress: true, deliveryAddress: { street: '  ' } }), empty);
  assert.deepEqual(orderDeliveryColumnsFromShipping({ method: 'gls', price: 8900 } as never), empty);
  assert.deepEqual(orderDeliveryColumnsFromShipping(undefined), empty);
});

registerTest('hasSeparateDeliveryAddress / deliveryInfoFromOrderRow: zpět z řádku orders', () => {
  const row = { delivery_recipient_name: null, delivery_street: 'Šeříková 682/33', delivery_city: 'Ostrava', delivery_zip: '70030' };
  assert.equal(hasSeparateDeliveryAddress(row), true);
  assert.equal(hasSeparateDeliveryAddress({ delivery_street: '   ' }), false);
  assert.equal(hasSeparateDeliveryAddress({}), false);
  assert.equal(hasSeparateDeliveryAddress(null), false);
  assert.deepEqual(deliveryInfoFromOrderRow(row), {
    differentAddress: true,
    deliveryAddress: { recipientName: '', street: 'Šeříková 682/33', city: 'Ostrava', zip: '70030' },
  });
  assert.deepEqual(deliveryInfoFromOrderRow({ delivery_street: null }), { differentAddress: false });
});

registerTest('recordingTrackFor / followupTrackKeys: záznam po webináři pro export do Kabinetu', () => {
  const state = { lastBulkAt: '2026-10-01T08:00:00Z', recipients: { 'jana@zs.cz': { sentAt: '2026-10-01T08:00:01Z', openedAt: '2026-10-01T09:10:00Z', openCount: 2 }, 'petr@zs.cz': { sentAt: '2026-10-01T08:00:02Z' } } };
  assert.deepEqual(recordingTrackFor(state, ' Jana@ZS.cz '), { recordingSentAt: '2026-10-01T08:00:01Z', recordingOpenedAt: '2026-10-01T09:10:00Z' });
  assert.deepEqual(recordingTrackFor(state, 'petr@zs.cz'), { recordingSentAt: '2026-10-01T08:00:02Z', recordingOpenedAt: null });
  assert.deepEqual(recordingTrackFor(state, 'nikdo@zs.cz'), { recordingSentAt: null, recordingOpenedAt: null });
  assert.deepEqual(recordingTrackFor(null, 'jana@zs.cz'), { recordingSentAt: null, recordingOpenedAt: null });
  assert.deepEqual(followupTrackKeys(['w1', 'w1', '', 'w2']), ['webinar_post_followup_track_v1_w1', 'webinar_post_followup_track_v1_w2']);
});

registerTest('lecturerLabel: štítek před jménem lektora podle počtu a rodu (T-132)', () => {
  assert.equal(lecturerLabel('František Cáb'), 'Lektor');
  assert.equal(lecturerLabel('František Cáb '), 'Lektor');
  assert.equal(lecturerLabel('Martina Kullová'), 'Lektorka');
  assert.equal(lecturerLabel('Jitka Krbcová a Eva Šrailová'), 'Lektorky');
  assert.equal(lecturerLabel('Eva Šrailová, Jitka Krbcová'), 'Lektorky');
  assert.equal(lecturerLabel('Petra Dočekalová, Kateřina Machová Ondřejová, Anna Rosová'), 'Lektorky');
  assert.equal(lecturerLabel('Vítek Škop a František Cáb'), 'Lektoři');
  assert.equal(lecturerLabel('František Cáb, Dominika Kruchňová'), 'Lektoři');
  // tituly a popisy kolem jména
  assert.equal(lecturerLabel('prof. RNDr. Naďa Vondrová, Ph.D. , Mgr. Radka Havlíčková, Ph.D. '), 'Lektorky');
  assert.equal(lecturerLabel('PhDr. Karel Vojíř, Ph.D.'), 'Lektor');
  assert.equal(lecturerLabel('Specialistka na financování škol Ing. Petra Schwarzová'), 'Lektorka');
  assert.equal(lecturerLabel('Psycholog a kouč Petr Šobra'), 'Lektor');
  assert.equal(lecturerLabel('Jiří Tencar, energetický expert, ČVUT'), 'Lektor');
  assert.equal(lecturerLabel('Eva Nečasová, AI dětem'), 'Lektorka');
  assert.equal(lecturerLabel('Autoři učebnic František Cáb a Martina Kullová'), 'Lektoři');
  assert.deepEqual(lecturerNames('František Cáb – Vividbooks, Tatiana Kárová – H–edu, ExpEdice'), ['František Cáb', 'Tatiana Kárová']);
  // nejmenovaní další lidé a texty bez jména zůstávají u původního „Lektoři“
  assert.equal(lecturerLabel('Vítek Škop a hosté'), 'Lektoři');
  assert.equal(lecturerLabel('Vítek Škop + speciální host'), 'Lektoři');
  assert.equal(lecturerLabel('Tým Vividbooks'), 'Lektoři');
  assert.equal(lecturerLabel(''), 'Lektoři');
  assert.equal(lecturerLabel(undefined), 'Lektoři');
  // ruční přepsání z adminu má přednost
  assert.equal(lecturerLabel('Jana Krejčí'), 'Lektor');
  assert.equal(lecturerLabel('Jana Krejčí', 'Lektorka'), 'Lektorka');
  assert.equal(lecturerLabel('František Cáb', ' Host: '), 'Host');
  assert.equal(lecturerLabel('František Cáb', '   '), 'Lektor');
});

/* ── T-512: Balíček prvňáčka — výběr Písanek a každý 15. balíček zdarma ── */

const T512_PRODUCTS = ([
  ['sb-1793632670127', 'Český jazyk 1. ročník / 1. díl', '75,-', '978-80-88558-85-9'],
  ['sb-1793632671263', 'Český jazyk 1. ročník / 2. díl', '75,-', '978-80-88558-86-6'],
  ['sb-1793632672419', 'Český jazyk 1. ročník / 3. díl', '75,-', '978-80-88558-87-3'],
  ['sb-1793632698619', 'Český jazyk – Čtení pro prvňáčky', '65,-', '978-80-88558-95-8'],
  ['6978d5ec11a51e62aaf9e233', 'Český jazyk – Čáranka pro vázané písmo', '65,-', 'PCJ1000'],
  ['6978d9a8fc84d8cb8d96e127', 'Český jazyk – Písanka pro vázané písmo / 1.díl', '39,-', 'PCJ1100'],
  ['6978d9d045e81826883d44f5', 'Český jazyk – Písanka pro vázané písmo / 2.díl', '39,-', 'PCJ1200'],
  ['6978d9ec4dc561fa9684c48a', 'Český jazyk – Písanka pro vázané písmo / 3.díl', '39,-', 'PCJ1300'],
  ['6772863ca77c64039e9a74db', 'Matematika 1. ročník / 1. díl', '75,-', 'PM1100'],
  ['677286689739a3a8d35d91a0', 'Matematika 1. ročník / 2. díl', '75,-', 'PM1200'],
  ['67728683a77c64039e9ac98b', 'Matematika 1. ročník / 3. díl', '75,-', 'PM1300'],
  ['6978f66398562191b68d249f', 'Matematika 1. ročník / Početníček', '65,-', 'PM1400'],
  ['67152e3886dc60b7c0e2360f', 'Prvouka 1. ročník / 1. díl', '75,-', 'PP1100'],
  ['67152e59b2423ee7483174e7', 'Prvouka 1. ročník / 2. díl', '75,-', 'PP1200'],
  ['shoptet-p-397', 'Žákovská knížka pro 1. ročník', '29 Kč', 'ZK1000'],
  ['6978da503c0ff6a73143f95e', 'Český jazyk – Písanka pro nevázané písmo / 1.díl', '39,-', 'PCJ1500'],
  ['6978da7ac5fd606c776ed17d', 'Český jazyk – Písanka pro nevázané písmo / 2.díl', '39,-', 'PCJ1600'],
  ['6978da93905234d001014e47', 'Český jazyk – Písanka pro nevázané písmo / 3.díl', '39,-', 'PCJ1700'],
  ['sb-pisanka-left-pcj1120-1785832709204', 'Český jazyk – Písanka pro vázané písmo – pro leváky / 1.díl', '39,-', 'PCJ1120'],
  ['sb-pisanka-left-pcj1220-1785832709929', 'Český jazyk – Písanka pro vázané písmo – pro leváky / 2.díl', '39,-', 'PCJ1220'],
  ['sb-pisanka-left-pcj1320-1785832714338', 'Český jazyk – Písanka pro vázané písmo – pro leváky / 3.díl', '39,-', 'PCJ1320'],
  ['sb-pisanka-left-pcj1520-1785832715151', 'Český jazyk – Písanka pro nevázané písmo – pro leváky / 1.díl', '39,-', 'PCJ1520'],
  ['sb-pisanka-left-pcj1620-1785832716120', 'Český jazyk – Písanka pro nevázané písmo – pro leváky / 2.díl', '39,-', 'PCJ1620'],
  ['sb-pisanka-left-pcj1720-1785832717082', 'Český jazyk – Písanka pro nevázané písmo – pro leváky / 3.díl', '39,-', 'PCJ1720'],
  ['6978dd91cb54fc1c0716667c', 'Český jazyk – Čáranka pro nevázané písmo', '65,-', 'PCJ1400'],
  ['sb-pisanka-velka-pcj1530-1785998656827', 'Český jazyk – Písanka velkých písmen / 1.díl', '39,-', 'PCJ1530'],
  ['sb-pisanka-velka-pcj1630-1785998657565', 'Český jazyk – Písanka velkých písmen / 2.díl', '39,-', 'PCJ1630'],
  ['sb-pisanka-velka-pcj1730-1785998658341', 'Český jazyk – Písanka velkých písmen / 3.díl', '39,-', 'PCJ1730'],
] as const).map(([id, name, price, sku]) => ({ id, name, price, shoptetId: sku, type: 'workbook', category: 'Český jazyk' }));

const T512_VAZANA = ['6978d9a8fc84d8cb8d96e127', '6978d9d045e81826883d44f5', '6978d9ec4dc561fa9684c48a'];
const T512_LEVACI = ['sb-pisanka-left-pcj1120-1785832709204', 'sb-pisanka-left-pcj1220-1785832709929', 'sb-pisanka-left-pcj1320-1785832714338'];

/** Stejná data jako připravený příkaz `web.sh uprav balicky …` (T-512). */
const T512_UPDATE = JSON.parse(readFileSync(resolve(dirname(new URL(import.meta.url).pathname), 'fixtures/t512-balicek-prvnacka.json'), 'utf8'));

const T512_BUNDLE: ProductBundleRecord = {
  id: 'bundle-ukazka-pocetnicek-prvouka',
  title: 'Balíček prvňáčka',
  bundleKind: 'standard',
  bundlePriceHaler: 84900,
  productIds: T512_PRODUCTS.slice(0, 15).map((p) => p.id),
  choiceGroups: T512_UPDATE.choiceGroups,
  freeEveryN: T512_UPDATE.freeEveryN,
};

function t512ToCheckout(lines: ReturnType<typeof buildBundleOrderCartLines>, withInstance = true): CheckoutItemInput[] {
  return lines.map((l) => ({
    productId: l.productId,
    productName: l.productName,
    quantity: l.quantity,
    unitPrice: l.unitPrice,
    bundleId: l.bundleId,
    bundleTitle: l.bundleTitle,
    ...(withInstance && l.bundleInstanceId ? { bundleInstanceId: l.bundleInstanceId } : {}),
  }));
}

registerTest('T-512 bundle-choices: varianty Písanek a výchozí varianta', () => {
  const groups = normalizeBundleChoiceGroups(T512_BUNDLE);
  assert.equal(groups.length, 1);
  assert.equal(groups[0].options.length, 5);
  const combos = bundleVariantCombos(T512_BUNDLE);
  assert.deepEqual(combos.map((c) => c.key), ['vazana', 'nevazana', 'vazana-levaci', 'nevazana-levaci', 'velka']);
  assert.equal(combos.find((c) => c.isDefault)?.key, 'vazana');
  const lev = combos.find((c) => c.key === 'vazana-levaci')!;
  assert.equal(lev.productIds.length, 15);
  assert.deepEqual(lev.productIds.slice(4, 7), T512_LEVACI, 'leváci na místě původních Písanek');
  assert.ok(!lev.productIds.some((id) => T512_VAZANA.includes(id)));
  // Čáranka podle písma: vázané (i leváci) → pro vázané, nevázané (i leváci) a velká písmena → pro nevázané
  const CV = '6978d5ec11a51e62aaf9e233';
  const CN = '6978dd91cb54fc1c0716667c';
  for (const c of combos) {
    assert.equal(c.productIds.length, 15, c.key);
    assert.equal(new Set(c.productIds).size, 15, c.key);
    const want = c.key === 'vazana' || c.key === 'vazana-levaci' ? CV : CN;
    const other = want === CV ? CN : CV;
    assert.ok(c.productIds.includes(want) && !c.productIds.includes(other), `Čáranka u ${c.key}`);
  }
  const velka = combos.find((c) => c.key === 'velka')!;
  assert.ok(velka.productIds.includes('sb-pisanka-velka-pcj1530-1785998656827'));
  assert.ok(!velka.productIds.some((id) => T512_VAZANA.includes(id)));
  // katalogová cena sady je u všech variant stejná (941 Kč)
  for (const c of combos) {
    const sum = c.productIds.reduce((a, id) => a + Number(String(T512_PRODUCTS.find((p) => p.id === id)!.price).replace(/[^0-9]/g, '')), 0);
    assert.equal(sum, 941, c.key);
  }
  // bez choiceGroups jediná základní varianta = dnešní obsah
  const plain = bundleVariantCombos({ ...T512_BUNDLE, choiceGroups: undefined });
  assert.equal(plain.length, 1);
  assert.deepEqual(plain[0].productIds, T512_BUNDLE.productIds);
  // neplatná skupina (nahrazuje id mimo balíček) se ignoruje
  assert.equal(normalizeBundleChoiceGroups({
    productIds: T512_BUNDLE.productIds,
    choiceGroups: [{ ...T512_UPDATE.choiceGroups[0], replaces: ['neexistuje'] }],
  }).length, 0);
});

registerTest('T-512 bundle-choices: každý 15. zdarma a rozdělení zdarma mezi varianty', () => {
  assert.equal(freeBundleCount(14, 15), 0);
  assert.equal(freeBundleCount(15, 15), 1);
  assert.equal(freeBundleCount(29, 15), 1);
  assert.equal(freeBundleCount(30, 15), 2);
  assert.equal(freeBundleCount(30, 0), 0);
  assert.equal(bundlesUntilNextFree(12, 15), 3);
  assert.equal(bundlesUntilNextFree(15, 15), 15);
  assert.deepEqual(distributeFreeBundles([{ key: 'a', qty: 3 }, { key: 'b', qty: 12 }], 1), { b: 1 });
  assert.deepEqual(distributeFreeBundles([{ key: 'a', qty: 1 }, { key: 'b', qty: 1 }], 2), { a: 1, b: 1 });
  assert.equal(bundleInstanceBase('abc#paid:vazana'), 'abc');
  assert.equal(bundleInstanceBase('stary-uuid'), 'stary-uuid');
});

registerTest('T-512 košík: 12 vázaných + 3 leváci → instance po variantách, 1 balíček zdarma', () => {
  const counts = { vazana: 12, 'vazana-levaci': 3 };
  const s = summarizeBundleOrder(T512_BUNDLE, counts, T512_PRODUCTS);
  assert.equal(s.totalSets, 15);
  assert.equal(s.freeSets, 1);
  assert.equal(s.payHaler, 14 * 84900);
  assert.equal(s.catalogHaler, 15 * 94100);
  const lines = buildBundleOrderCartLines(T512_PRODUCTS, T512_BUNDLE, 'obj1', counts);
  const byInst = new Map<string, typeof lines>();
  for (const l of lines) byInst.set(l.bundleInstanceId!, [...(byInst.get(l.bundleInstanceId!) ?? []), l]);
  assert.deepEqual([...byInst.keys()].sort(), ['obj1#free:vazana', 'obj1#paid:vazana', 'obj1#paid:vazana-levaci']);
  for (const [, ls] of byInst) assert.equal(ls.length, 15);
  assert.ok(byInst.get('obj1#paid:vazana')!.every((l) => l.quantity === 11));
  assert.ok(byInst.get('obj1#free:vazana')!.every((l) => l.quantity === 1 && l.unitPrice === 0));
  assert.ok(byInst.get('obj1#paid:vazana-levaci')!.every((l) => l.quantity === 3));
  assert.equal(byInst.get('obj1#paid:vazana-levaci')![0].bundleVariantLabel, 'Vázané písmo pro leváky');
  const total = lines.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0);
  assert.equal(total, 14 * 84900);
  // zpětné načtení počtů z košíku (pro úpravu na stránce balíčku)
  const back = readBundleOrderFromCart(lines, T512_BUNDLE);
  assert.deepEqual(back.counts, counts);
  assert.equal(back.totalSets, 15);
});

registerTest('T-512 validateCheckoutPricing: 15 smíšených → 1 zdarma projde, 14 → 0 zdarma', () => {
  const bundles = [T512_BUNDLE];
  const l15 = buildBundleOrderCartLines(T512_PRODUCTS, T512_BUNDLE, 'a', { vazana: 12, 'vazana-levaci': 2, 'nevazana-levaci': 1 });
  assert.equal(validateCheckoutPricing(t512ToCheckout(l15), T512_PRODUCTS, bundles as any), null);
  const l14 = buildBundleOrderCartLines(T512_PRODUCTS, T512_BUNDLE, 'b', { vazana: 11, nevazana: 3 });
  assert.ok(!l14.some((l) => l.unitPrice === 0), '14 balíčků → nic zdarma');
  assert.equal(validateCheckoutPricing(t512ToCheckout(l14), T512_PRODUCTS, bundles as any), null);
  // 1 balíček (jako dřív jediné přidání) i s instancí
  const l1 = buildBundleOrderCartLines(T512_PRODUCTS, T512_BUNDLE, 'c', { vazana: 1 });
  assert.equal(validateCheckoutPricing(t512ToCheckout(l1), T512_PRODUCTS, bundles as any), null);
  // 14 balíčků, ale klient si přidal 1 zdarma → chyba
  const fake14 = buildBundleOrderCartLines(T512_PRODUCTS, { ...T512_BUNDLE, freeEveryN: 14 }, 'd', { vazana: 14 });
  assert.match(String(validateCheckoutPricing(t512ToCheckout(fake14), T512_PRODUCTS, bundles as any)), /zdarma/);
  // bez freeEveryN žádné zdarma
  assert.match(
    String(validateCheckoutPricing(t512ToCheckout(l15), T512_PRODUCTS, [{ ...T512_BUNDLE, freeEveryN: undefined }] as any)),
    /zdarma/,
  );
});

registerTest('T-512 validateCheckoutPricing: podvržené 2 zdarma u 15 balíčků → chyba', () => {
  const lines = buildBundleOrderCartLines(T512_PRODUCTS, T512_BUNDLE, 'x', { vazana: 15 });
  const items = t512ToCheckout(lines).map((l) => {
    if (l.bundleInstanceId === 'x#paid:vazana') return { ...l, quantity: 13 };
    if (l.bundleInstanceId === 'x#free:vazana') return { ...l, quantity: 2 };
    return l;
  });
  assert.match(String(validateCheckoutPricing(items, T512_PRODUCTS, [T512_BUNDLE] as any)), /zdarma/);
  // zdarma instance s nenulovou cenou nebo placená instance s nulovými cenami → chyba
  const zeroPaid = t512ToCheckout(lines).map((l) => (l.bundleInstanceId === 'x#paid:vazana' ? { ...l, unitPrice: 0 } : l));
  assert.ok(validateCheckoutPricing(zeroPaid, T512_PRODUCTS, [T512_BUNDLE] as any));
});

registerTest('T-512 validateCheckoutPricing: neplatná kombinace variant → chyba', () => {
  const lines = buildBundleOrderCartLines(T512_PRODUCTS, T512_BUNDLE, 'y', { vazana: 2 });
  // Písanka 3 vázaná vyměněná za Písanku 3 pro leváky → mix variant v jedné sadě
  const mixed = t512ToCheckout(lines).map((l) => (
    l.productId === T512_VAZANA[2] ? { ...l, productId: T512_LEVACI[2] } : l
  ));
  assert.match(String(validateCheckoutPricing(mixed, T512_PRODUCTS, [T512_BUNDLE] as any)), /neodpovídá aktuálnímu balíčku/);
  // chybějící sešit v sadě
  const missing = t512ToCheckout(lines).filter((l) => l.productId !== 'shoptet-p-397');
  assert.ok(validateCheckoutPricing(missing, T512_PRODUCTS, [T512_BUNDLE] as any));
  // obě sady Písanek naráz v jedné instanci
  const both = [...t512ToCheckout(lines), ...T512_LEVACI.map((id) => ({ ...t512ToCheckout(lines)[0], productId: id }))];
  assert.ok(validateCheckoutPricing(both, T512_PRODUCTS, [T512_BUNDLE] as any));
});

registerTest('T-512 validateCheckoutPricing: starý klient bez bundleInstanceId → jako dřív', () => {
  const one = buildBundleOrderCartLines(T512_PRODUCTS, T512_BUNDLE, 'z', { vazana: 1 });
  assert.equal(validateCheckoutPricing(t512ToCheckout(one, false), T512_PRODUCTS, [T512_BUNDLE] as any), null);
  // dvě přidání starým klientem (2 instance po 1 ks, bez id) server odmítal a odmítá dál
  const twice = [...t512ToCheckout(one, false), ...t512ToCheckout(one, false)];
  assert.ok(validateCheckoutPricing(twice, T512_PRODUCTS, [T512_BUNDLE] as any));
  // dvě instance s id (nový klient, dřív odmítnuté) teď projdou
  const two = [
    ...t512ToCheckout(buildBundleOrderCartLines(T512_PRODUCTS, T512_BUNDLE, 'p', { vazana: 1 })),
    ...t512ToCheckout(buildBundleOrderCartLines(T512_PRODUCTS, T512_BUNDLE, 'q', { vazana: 1 })),
  ];
  assert.equal(validateCheckoutPricing(two, T512_PRODUCTS, [T512_BUNDLE] as any), null);
  // balíček bez choiceGroups/freeEveryN s instancí funguje stejně
  const plainBundle = { ...T512_BUNDLE, choiceGroups: undefined, freeEveryN: undefined };
  const plain = buildBundleOrderCartLines(T512_PRODUCTS, plainBundle, 'r', { zakladni: 2 });
  assert.equal(validateCheckoutPricing(t512ToCheckout(plain), T512_PRODUCTS, [plainBundle] as any), null);
});

registerTest('T-512 validateCheckoutPricing: školní řádek bundle:<id> (14 placených + 1 zdarma)', () => {
  const row = (quantity: number, unitPrice: number) => ({
    productId: `bundle:${T512_BUNDLE.id}`,
    productName: T512_BUNDLE.title,
    quantity,
    unitPrice,
    bundleId: T512_BUNDLE.id,
    bundleTitle: T512_BUNDLE.title,
  });
  assert.equal(validateCheckoutPricing([row(14, 84900), row(1, 0)], T512_PRODUCTS, [T512_BUNDLE] as any), null);
  assert.equal(validateCheckoutPricing([row(3, 84900)], T512_PRODUCTS, [T512_BUNDLE] as any), null);
  assert.ok(validateCheckoutPricing([row(13, 84900), row(2, 0)], T512_PRODUCTS, [T512_BUNDLE] as any));
  assert.ok(validateCheckoutPricing([row(3, 80000)], T512_PRODUCTS, [T512_BUNDLE] as any));
});

await run();
