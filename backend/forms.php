<?php
/*
 * Tech for Good Community London: form endpoint.
 *
 * Receives every form on the website and emails it to the organisers with PHP's mail().
 * One file, no dependencies, PHP 7.4+. Deployed by hand to our goneo web space.
 *
 * With JavaScript, the site sends the form with fetch() (Accept: application/json) plus a
 * ready-made email: _subject, _body and _reply_to (see website/src/lib/form-email.ts). The
 * browser has already checked the required fields, so we trust it and only check what protects
 * the email itself. We answer {"ok": true} or {"ok": false, "error": "..."}.
 *
 * Without JavaScript, the browser posts the raw fields as a normal page load. We build a simple
 * email from them and answer with a small HTML page that links back to the form.
 */

declare(strict_types=1);

// --- Settings --------------------------------------------------------------------------------

/** Who receives the form emails. */
const RECIPIENT = 'TODO@example.org';

/**
 * Who the emails come from. goneo only sends mail() with a sender ("-f") that is an existing
 * mailbox on a domain hosted at goneo. People's own addresses go in Reply-To.
 */
const SENDER = 'TODO@example.org';
const SENDER_NAME = 'Tech for Good website';

/** Websites allowed to send forms (scheme + host, no trailing slash). */
const ALLOWED_ORIGINS = [
    'https://techforgood.london',
    'https://www.techforgood.london',
    'http://localhost:4321', // npm run dev
];

const SUBJECT_PREFIX = '[Tech for Good] ';
const MAX_FIELD = 5000;   // characters per field
const MAX_BODY = 20000;   // characters in the whole email text
const MAX_SUBJECT = 150;  // characters after the prefix

// --- Handling the request --------------------------------------------------------------------

$wantsJson = strpos($_SERVER['HTTP_ACCEPT'] ?? '', 'application/json') !== false;

$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if (in_array($origin, ALLOWED_ORIGINS, true)) {
    header('Access-Control-Allow-Origin: ' . $origin);
}
header('Vary: Origin');

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
if ($method === 'OPTIONS') {
    // The site sends "simple" requests, so browsers don't preflight. Answer anyway, just in case.
    header('Access-Control-Allow-Methods: POST');
    header('Access-Control-Allow-Headers: Accept, Content-Type');
    http_response_code(204);
    exit;
}

$backLink = sameSiteReferer();

if ($method !== 'POST') {
    header('Allow: POST, OPTIONS');
    respond(405, false, 'This address only accepts form submissions.', $wantsJson, null);
}

// Sent by a browser on another website: don't send the email.
if ($origin !== '' && $origin !== 'null' && !in_array($origin, ALLOWED_ORIGINS, true)) {
    respond(403, false, 'Forms can only be sent from our website.', $wantsJson, null);
}

$isUrlEncoded = stripos($_SERVER['CONTENT_TYPE'] ?? '', 'application/x-www-form-urlencoded') === 0;
$fields = readFields($isUrlEncoded ? parseFormBody(file_get_contents('php://input') ?: '') : $_POST);

// Spam trap: people never see the "website" field, bots fill it in. Pretend it worked.
if (($fields['website'] ?? '') !== '') {
    respond(200, true, '', $wantsJson, $backLink);
}

$problem = check($fields);
if ($problem !== null) {
    respond(400, false, $problem, $wantsJson, $backLink);
}

$email = buildEmail($fields, $backLink);
if (!sendEmail($email)) {
    error_log("tech4good forms: mail() failed for the '" . ($fields['form'] ?? '?') . "' form");
    respond(500, false, 'Sorry, the message could not be sent. Please try again later.', $wantsJson, $backLink);
}
respond(200, true, '', $wantsJson, $backLink);

// --- Reading and checking --------------------------------------------------------------------

/**
 * The form-encoded request body as name => list of values. Parsed by hand because PHP's $_POST
 * keeps only the last value of a repeated name like "needs" (it expects "needs[]").
 */
function parseFormBody(string $raw): array
{
    $values = [];
    foreach (explode('&', $raw) as $pair) {
        if ($pair === '') {
            continue;
        }
        $parts = explode('=', $pair, 2);
        $values[urldecode($parts[0])][] = urldecode($parts[1] ?? '');
    }
    return $values;
}

/** Trimmed string fields. Multiple values (e.g. ticked "needs" chips) are joined with ", ". */
function readFields(array $post): array
{
    $fields = [];
    foreach ($post as $key => $value) {
        if (is_array($value)) {
            $value = implode(', ', array_filter($value, function ($v) {
                return is_string($v) && trim($v) !== '';
            }));
        }
        if (!is_string($value)) {
            continue;
        }
        // Normalise line endings and drop control characters other than tab and newline.
        $value = str_replace(["\r\n", "\r"], "\n", $value);
        $value = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', $value) ?? '';
        $fields[(string) $key] = trim($value);
    }
    return $fields;
}

/** The first problem with the submission, or null if it's fine. */
function check(array $fields): ?string
{
    if (($fields['form'] ?? '') === '') {
        return 'Unknown form.';
    }
    foreach ($fields as $key => $value) {
        if (mb_strlen($value) > ($key === '_body' ? MAX_BODY : MAX_FIELD)) {
            return 'Some of your answers are too long.';
        }
    }
    foreach (['email', '_reply_to'] as $field) {
        if (($fields[$field] ?? '') !== '' && filter_var($fields[$field], FILTER_VALIDATE_EMAIL) === false) {
            return 'Please check your email address.';
        }
    }
    return null;
}

// --- The email -------------------------------------------------------------------------------

/** ['subject' => ..., 'body' => ..., 'reply_to' => ...] */
function buildEmail(array $fields, ?string $page): array
{
    // Subject: the site's version if there is one, always with our prefix and a length limit.
    $subject = oneLine($fields['_subject'] ?? '');
    if (strpos($subject, SUBJECT_PREFIX) === 0) {
        $subject = substr($subject, strlen(SUBJECT_PREFIX));
    }
    if ($subject === '') {
        $name = oneLine($fields['name'] ?? '');
        $subject = ucfirst($fields['form']) . ' form' . ($name !== '' ? " – $name" : '');
    }
    $subject = SUBJECT_PREFIX . mb_substr($subject, 0, MAX_SUBJECT);

    $body = $fields['_body'] ?? '';
    if ($body === '') {
        $body = bodyFromRawFields($fields, $page);
    }

    $replyTo = ($fields['_reply_to'] ?? '') ?: ($fields['email'] ?? '');

    return ['subject' => $subject, 'body' => $body, 'reply_to' => $replyTo !== '' ? $replyTo : null];
}

/**
 * The email for a form sent without the site's script. Simpler than the browser's version: it
 * only knows field names, not the labels on the page ("organisation", not "Organisation or project").
 */
function bodyFromRawFields(array $fields, ?string $page): string
{
    $short = [];
    $long = [];
    foreach ($fields as $key => $value) {
        if ($key === 'website' || $key[0] === '_' || $value === '') {
            continue;
        }
        $label = ucfirst(str_replace('_', ' ', $key));
        if ($value === 'on') {
            $short[] = "[x] $label";
        } elseif (mb_strlen($value) > 60 || strpos($value, "\n") !== false) {
            $long[] = "$label\n$value";
        } else {
            $short[] = "$label: $value";
        }
    }
    $blocks = $short ? array_merge([implode("\n", $short)], $long) : $long;
    $blocks[] = "--\nSent without JavaScript" . ($page !== null ? " from $page" : '');
    return implode("\n\n", $blocks);
}

function sendEmail(array $email): bool
{
    $headers = [
        'From: ' . encodeHeader(SENDER_NAME) . ' <' . SENDER . '>',
        'MIME-Version: 1.0',
        'Content-Type: text/plain; charset=UTF-8',
        'Content-Transfer-Encoding: quoted-printable',
        'Auto-Submitted: auto-generated',
    ];
    if ($email['reply_to'] !== null) {
        $headers[] = 'Reply-To: <' . $email['reply_to'] . '>';
    }
    $body = quoted_printable_encode(str_replace("\n", "\r\n", $email['body']));

    return mail(RECIPIENT, encodeHeader($email['subject']), $body, implode("\r\n", $headers), '-f' . SENDER);
}

/** RFC 2047 encoding for non-ASCII header text (names, the en dash in the subject). */
function encodeHeader(string $text): string
{
    $text = oneLine($text);
    return preg_match('/[^\x20-\x7E]/', $text) ? mb_encode_mimeheader($text, 'UTF-8', 'B', "\r\n", 9) : $text;
}

/** Collapses all whitespace, including line breaks (which would allow header injection). */
function oneLine(string $text): string
{
    return trim(preg_replace('/\s+/u', ' ', $text) ?? '');
}

// --- Responses -------------------------------------------------------------------------------

/** The page the form was sent from, if it's on our own website. */
function sameSiteReferer(): ?string
{
    $referer = $_SERVER['HTTP_REFERER'] ?? '';
    $parts = parse_url($referer);
    if (!$parts || empty($parts['scheme']) || empty($parts['host'])) {
        return null;
    }
    $origin = $parts['scheme'] . '://' . $parts['host'] . (isset($parts['port']) ? ':' . $parts['port'] : '');
    return in_array($origin, ALLOWED_ORIGINS, true) ? strtok($referer, '#') : null;
}

/** Answers and stops: JSON for the site's script, a small HTML page for a plain form post. */
function respond(int $status, bool $ok, string $error, bool $json, ?string $backLink): void
{
    http_response_code($status);
    header('Cache-Control: no-store');

    if ($json) {
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode($ok ? ['ok' => true] : ['ok' => false, 'error' => $error]);
        exit;
    }

    header('Content-Type: text/html; charset=utf-8');
    $title = $ok ? 'Thanks, your message was sent' : 'Sorry, something went wrong';
    $text = $ok ? 'We’ve got it and will get back to you by email.' : $error;
    if (!$ok && $backLink !== null) {
        $text .= ' Your answers should still be there if you go back.';
    }
    $back = $backLink !== null ? '<p><a href="' . htmlspecialchars($backLink) . '">← Back to the website</a></p>' : '';
    echo '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">'
        . '<meta name="viewport" content="width=device-width, initial-scale=1">'
        . '<meta name="robots" content="noindex">'
        . '<title>' . htmlspecialchars($title) . '</title>'
        . '<style>body{font:18px/1.6 system-ui,sans-serif;max-width:36rem;margin:15vh auto;padding:0 1.5rem;color:#0f1f3d}'
        . 'a{color:#1d4ed8}</style></head><body>'
        . '<h1>' . htmlspecialchars($title) . '</h1><p>' . htmlspecialchars($text) . '</p>' . $back
        . '</body></html>';
    exit;
}
