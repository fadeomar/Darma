// Codes, names and references adapted from Delphi Tools (0BSD). Explanations written for Darma.
export const classes = [
  { id: 1, name: "Information", summary: "The request arrived and work continues." },
  { id: 2, name: "Success", summary: "The request worked." },
  { id: 3, name: "Redirection", summary: "The client needs to look somewhere else, or use its saved copy." },
  { id: 4, name: "Client error", summary: "Something about the request needs to change." },
  { id: 5, name: "Server error", summary: "The request may be fine, but the server could not complete it." },
] as const;

export type HttpStatus = { code: number; name: string; source: string; url: string; meaning: string; next: string; note?: string };

const cacheable = new Set([200, 203, 204, 206, 300, 301, 308, 404, 405, 410, 414, 501]);

/** code | name | RFC | section | what it means | what to do | optional note */
const rows = `
100|Continue|9110|15.2.1|The server has seen the headers and is ready for the body.|Send the rest of the request. Most HTTP libraries do this for you.
101|Switching Protocols|9110|15.2.2|The server agrees to change protocol on this connection.|Expected when a WebSocket connection opens.
102|Processing|2518|10.1|The server is still working on a WebDAV request.|Keep waiting for the final response.|Removed from later WebDAV standards.
103|Early Hints|8297|2|Early headers arrive before the final response.|Use it to preload styles, scripts or fonts while the page is prepared.
200|OK|9110|15.3.1|The request worked and the response holds the result.|Nothing to fix. Do not use it to send error messages.
201|Created|9110|15.3.2|A new item was created.|Send a Location header that points to the new item.
202|Accepted|9110|15.3.3|The request was accepted, but the work is not finished.|Give the client a way to check progress.
203|Non-Authoritative Information|9110|15.3.4|A proxy changed the original response.|Check the proxy if the content is not what you expect.
204|No Content|9110|15.3.5|The request worked and there is no body to return.|Useful after a delete or save. Do not try to read a body.
205|Reset Content|9110|15.3.6|The request worked and the client should clear the form or view.|Reset the form that sent the request.
206|Partial Content|9110|15.3.7|Only the requested part of the file is included.|Expected for video seeking and resumed downloads.
207|Multi-Status|4918|11.1|One WebDAV response holds several results.|Read the status of each item in the body.
208|Already Reported|5842|7.1|A WebDAV item was already listed in this response.|No action needed.
226|IM Used|3229|10.4.1|The response holds only the changes since an earlier version.|Rarely used. Apply the changes to the saved copy.
300|Multiple Choices|9110|15.4.1|More than one version of the resource is available.|Choose one of the options in the response.
301|Moved Permanently|9110|15.4.2|The page has a new permanent address.|Update links to the new address. Browsers may remember this redirect for a long time.
302|Found|9110|15.4.3|The page is at a different address for now.|Keep using the original address. Choose 307 if the request method must not change.
303|See Other|9110|15.4.4|The result is at another address, to be opened with GET.|Use it after a form is sent, so that refreshing does not send it again.
304|Not Modified|9110|15.4.5|The saved copy is still up to date.|Use the cached copy. The response has no body.
305|Use Proxy|9110|15.4.6|The resource had to be opened through a proxy.|Do not use it.|Deprecated for security reasons.
306|(Unused)|9110|15.4.7|Reserved, with no current meaning.|Do not use it.|Unused.
307|Temporary Redirect|9110|15.4.8|The page is at a different address for now, and the method must stay the same.|Use it to redirect a POST request temporarily.
308|Permanent Redirect|9110|15.4.9|The page has a new permanent address, and the method must stay the same.|Use it when a permanent redirect must keep POST as POST.
400|Bad Request|9110|15.5.1|The server cannot understand the request.|Check the JSON, headers and address for mistakes.
401|Unauthorized|9110|15.5.2|The client has not proved who it is.|Sign in again, or check that the token is present and has not expired.
402|Payment Required|9110|15.5.3|Reserved for payment. Some services use it for billing problems.|Check the account or plan with the service.|Reserved for future use.
403|Forbidden|9110|15.5.4|The server understood the request but will not allow it.|Check permissions. Signing in again may not help.
404|Not Found|9110|15.5.5|Nothing was found at this address.|Check the address. If the page moved, add a redirect.
405|Method Not Allowed|9110|15.5.6|The address exists but does not accept this method.|Read the Allow header to see which methods work.
406|Not Acceptable|9110|15.5.7|The server has no version that matches the Accept headers.|Change the Accept header to a type the server offers.
407|Proxy Authentication Required|9110|15.5.8|A proxy needs the client to sign in.|Check the proxy settings on the network.
408|Request Timeout|9110|15.5.9|The client took too long to send the request.|Try again, and check for a slow connection.
409|Conflict|9110|15.5.10|The request clashes with the current state of the item.|Load the latest version, combine the changes and try again.
410|Gone|9110|15.5.11|The page was removed on purpose and will not return.|Remove links to it. Use 404 if you are not sure.
411|Length Required|9110|15.5.12|The server needs a Content-Length header.|Add the size of the body to the request.
412|Precondition Failed|9110|15.5.13|A condition in the headers, such as If-Match, was not met.|Load the latest version before saving again.
413|Content Too Large|9110|15.5.14|The body is larger than the server allows.|Send a smaller file, or raise the upload limit on the server and proxy.
414|URI Too Long|9110|15.5.15|The address is longer than the server allows.|Move long data from the address into the request body.
415|Unsupported Media Type|9110|15.5.16|The server does not accept this content type.|Check the Content-Type header, for example application/json.
416|Range Not Satisfiable|9110|15.5.17|The requested part of the file does not exist.|Ask for a range inside the file size, or restart the download.
417|Expectation Failed|9110|15.5.18|The server cannot meet the Expect header.|Send the request again without the Expect header.
418|(Unused)|9110|15.5.19|Known as "I'm a teapot", from an April Fools' joke.|Do not use it for real errors.|Reserved so that it is not given another meaning.
421|Misdirected Request|9110|15.5.20|The request reached a server that does not handle this host.|Try again on a new connection, and check the certificate and host setup.
422|Unprocessable Content|9110|15.5.21|The format is correct but the values are not acceptable.|Show which fields need to change.
423|Locked|4918|11.3|The WebDAV item is locked.|Wait for the lock to be released.
424|Failed Dependency|4918|11.4|The action failed because an earlier one failed.|Fix the first failure, then try again.
425|Too Early|8470|5.2|The server will not risk handling a request that could be replayed.|Try again after the secure connection is fully open.
426|Upgrade Required|9110|15.5.22|The server needs a different protocol.|Read the Upgrade header to see which one.
428|Precondition Required|6585|3|The server needs a condition such as If-Match, to prevent lost changes.|Load the item, then send its ETag with the update.
429|Too Many Requests|6585|4|Too many requests arrived in a short time.|Slow down, and wait for the time in the Retry-After header if there is one.
431|Request Header Fields Too Large|6585|5|The headers are too large.|Clear old cookies, or send smaller headers.
451|Unavailable For Legal Reasons|7725|3|Access is blocked because of a legal demand.|The response should explain who made the demand.
500|Internal Server Error|9110|15.6.1|Something unexpected went wrong on the server.|Check the server logs for the first error.
501|Not Implemented|9110|15.6.2|The server does not support this method at all.|Check the method, or add support for it.
502|Bad Gateway|9110|15.6.3|A proxy received an invalid response from the server behind it.|Check that the application is running and that the proxy points to it.
503|Service Unavailable|9110|15.6.4|The server is overloaded or down for maintenance.|Try again later. Site owners should send a Retry-After header.
504|Gateway Timeout|9110|15.6.5|A proxy waited too long for the server behind it.|Look for slow queries or calls, then review the timeout.
505|HTTP Version Not Supported|9110|15.6.6|The server does not support this version of HTTP.|Use a version the server supports.
506|Variant Also Negotiates|2295|8.1|The server is set up incorrectly for choosing between versions.|Check the content negotiation settings.
507|Insufficient Storage|4918|11.5|The server has no space to save the item.|Free some storage on the server.
508|Loop Detected|5842|7.2|The server stopped because it found an endless loop.|Check WebDAV links that point back to themselves.
510|Not Extended|2774|7|The request needs an extension that it did not include.|Rarely used in practice.|The standard behind it is now historic.
511|Network Authentication Required|6585|6|The network needs you to sign in first.|Open a browser and sign in to the Wi-Fi network.
`;

export const statuses: HttpStatus[] = rows.trim().split("\n").map((row) => {
  const [code, name, rfc, section, meaning, next, note] = row.trim().split("|");
  return { code: Number(code), name, source: `RFC ${rfc}, section ${section}`, url: `https://www.rfc-editor.org/rfc/rfc${rfc}.html#section-${section}`, meaning, next, note };
});

export const isCacheable = (code: number) => cacheable.has(code);

/** Every word must match, so "too large" and "proxy timeout" both work. "4xx" finds a whole group. */
export function findStatuses(query: string, group: number) {
  const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  return statuses.filter((status) => {
    if (group && Math.floor(status.code / 100) !== group) return false;
    const text = `${status.name} ${status.meaning} ${status.next}`.toLowerCase();
    return words.every((word) => /^[1-5]xx$/.test(word) ? String(status.code)[0] === word[0] : /^\d+$/.test(word) ? String(status.code).startsWith(word) : text.includes(word));
  });
}
