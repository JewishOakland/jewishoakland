<?php
/**
 * Plugin Name: TV screen: today's study
 * Description: /wp-json/chabad-tv/v1/study gives the TV screen (jewishoakland.org/tv/) today's Chitas and Rambam
 *              from chabad.org's Daily Study feed, which browsers can't read directly. Checked at most once an hour;
 *              if chabad.org can't be reached, the last good answer is used.
 *
 * Install as a must-use plugin: copy this file to wp-content/mu-plugins/. It needs no settings.
 */

if (!defined('ABSPATH')) {
	exit;
}

const CHABAD_TV_STUDY_FEED = 'https://www.chabad.org/tools/rss/dailystudy_rss.xml';

/** Shorten the feed's wording to fit one line on the screen. */
function chabad_tv_study_lines($xml) {
	$out = array();
	foreach ($xml->channel->item as $item) {
		$title = trim((string) $item->title);
		$text = trim(html_entity_decode((string) $item->description, ENT_QUOTES | ENT_HTML5, 'UTF-8'));
		$text = preg_replace('/^Today\'s (Lessons?|Psalms|Tehillim):\s*/i', '', $text);
		if ($title === 'Daily Chumash with Rashi' && preg_match('/^Parshat (.+?), (\w+) Portion/i', $text, $m)) {
			$aliyah = array('1st' => 'Rishon', '2nd' => 'Sheni', '3rd' => 'Shlishi', '4th' => 'Revi’i', '5th' => 'Chamishi', '6th' => 'Shishi', '7th' => 'Shvi’i');
			$out['chumash'] = array('Chumash', $m[1] . ' · ' . ($aliyah[strtolower($m[2])] ?? $m[2] . ' portion'));
		} elseif ($title === 'Daily Tehilim - Psalms') {
			$out['tehillim'] = array('Tehillim', preg_replace('/(\d)-(\d)/', '$1–$2', $text));
		} elseif ($title === 'Daily Tanya') {
			// "Likutei Amarim, beginning of Chapter 9" becomes "Likkutei Amarim 9"
			$text = preg_replace('/^Likutei Amarim/i', 'Likkutei Amarim', $text);
			$out['tanya'] = array('Tanya', preg_replace('/,?\s*(?:(?:beginning|middle|end) of )?Chapter (\d+)/i', ' $1', $text));
		} elseif (strpos($title, 'Rambam - 3 Chapter') !== false) {
			// "Edut - Chapter 5, Edut - Chapter 6, Edut - Chapter 7" becomes "Edut 5–7"
			$parts = array();
			foreach (preg_split('/,\s*/', $text) as $p) {
				if (preg_match('/^(.+?) - Chapter (\d+)$/', $p, $m)) $parts[$m[1]][] = $m[2];
			}
			$text = $parts ? implode(', ', array_map(function ($book, $ch) {
				return $book . ' ' . (count($ch) > 1 ? reset($ch) . '–' . end($ch) : $ch[0]);
			}, array_keys($parts), $parts)) : $text;
			$out['rambam3'] = array('Rambam · 3', $text);
		} elseif (strpos($title, 'Rambam - 1 Chapter') !== false) {
			$out['rambam1'] = array('Rambam · 1', preg_replace('/ - Chapter (\d+)/', ' $1', $text));
		} elseif ($title === 'Daily Mitzvah - Sefer Hamitzvot') {
			$out['mitzvah'] = array('Mitzvah', preg_replace('/ Commandments? /', ' ', $text));
		}
	}
	$order = array('chumash', 'tehillim', 'tanya', 'rambam3', 'rambam1', 'mitzvah');
	$list = array();
	foreach ($order as $k) {
		if (isset($out[$k])) $list[] = array('label' => $out[$k][0], 'text' => $out[$k][1]);
	}
	// "Chabad.org Daily Study - December 22, 2026 - Tevet 12, 5787"
	$date = preg_match('/ - (\w+ \d+, \d{4}) - /', (string) $xml->channel->title, $m) ? gmdate('Y-m-d', strtotime($m[1])) : '';
	return array('date' => $date, 'items' => $list);
}

function chabad_tv_study() {
	$cached = get_transient('chabad_tv_study');
	if ($cached) return $cached;
	$data = null;
	$r = wp_remote_get(CHABAD_TV_STUDY_FEED, array('timeout' => 15, 'user-agent' => 'Mozilla/5.0 (Chabad Oakland TV; jewishoakland.org)'));
	if (!is_wp_error($r) && wp_remote_retrieve_response_code($r) === 200) {
		$prev = libxml_use_internal_errors(true);
		$xml = simplexml_load_string(wp_remote_retrieve_body($r));
		libxml_use_internal_errors($prev);
		if ($xml && isset($xml->channel)) $data = chabad_tv_study_lines($xml);
	}
	if ($data && $data['items']) {
		update_option('chabad_tv_study_last', $data, false);
	} else {
		$data = get_option('chabad_tv_study_last', array('date' => '', 'items' => array()));
	}
	set_transient('chabad_tv_study', $data, $data['items'] ? HOUR_IN_SECONDS : 10 * MINUTE_IN_SECONDS);
	return $data;
}

add_action('rest_api_init', function () {
	register_rest_route('chabad-tv/v1', '/study', array(
		'methods' => 'GET',
		'permission_callback' => '__return_true',
		'callback' => function () {
			$res = rest_ensure_response(chabad_tv_study());
			$res->header('Cache-Control', 'public, max-age=600');
			return $res;
		},
	));
});
