import {isDeepStrictEqual} from 'node:util';
import {Instant, LocalDateTime, TimeZone, ZoneOffset, ZoneRules} from '../src';

describe('A value object representing a timezone', () => {
    it('provides a constant for the UTC timezone', () => {
        expect(TimeZone.UTC.equals(TimeZone.of('UTC'))).toBe(true);
    });

    it('can be created from its ID', () => {
        const timezone = TimeZone.of('America/Sao_Paulo');

        expect(timezone.getId()).toBe('America/Sao_Paulo');
    });

    it('should reject invalid timezone IDs', () => {
        expect(() => TimeZone.of('America')).toThrow('The timezone America is not supported.');
    });

    it('can be converted to a string representation of the timezone', () => {
        expect(TimeZone.of('America/Sao_Paulo').toString()).toBe('America/Sao_Paulo');

        expect(TimeZone.of('UTC').toString()).toBe('UTC');
    });

    it('should be comparable', () => {
        const one = TimeZone.of('Asia/Tokyo');
        const two = TimeZone.of('America/Sao_Paulo');
        const three = TimeZone.of('Asia/Tokyo');

        expect(one.equals(two)).toBe(false);
        expect(one.equals(three)).toBe(true);
    });

    it('should serialize to JSON', () => {
        const localDate = TimeZone.of('Europe/London');

        expect(localDate.toJSON()).toBe('Europe/London');
    });

    it.each([
        'CET',
        'CST6CDT',
        'EET',
        'EST',
        'EST5EDT',
        'Etc/GMT',
        'Etc/GMT+1',
        'Etc/GMT+10',
        'Etc/GMT+11',
        'Etc/GMT+12',
        'Etc/GMT+2',
        'Etc/GMT+3',
        'Etc/GMT+4',
        'Etc/GMT+5',
        'Etc/GMT+6',
        'Etc/GMT+7',
        'Etc/GMT+8',
        'Etc/GMT+9',
        'Etc/GMT-1',
        'Etc/GMT-10',
        'Etc/GMT-11',
        'Etc/GMT-12',
        'Etc/GMT-13',
        'Etc/GMT-14',
        'Etc/GMT-2',
        'Etc/GMT-3',
        'Etc/GMT-4',
        'Etc/GMT-5',
        'Etc/GMT-6',
        'Etc/GMT-7',
        'Etc/GMT-8',
        'Etc/GMT-9',
        'Etc/UTC',
        'HST',
        'MET',
        'MST',
        'MST7MDT',
        'PST8PDT',
        'WET',
    ])('supports non-continental "%s" timezone', timeZone => {
        expect(TimeZone.of(timeZone).toString()).toBe(timeZone);
    });

    it.each([
        'UTC',
        'GMT',
        'Etc/UTC',
        'Etc/GMT',
    ])('lists "%s" as an equivalent of UTC with the same offset', timeZone => {
        expect(
            TimeZone.of(timeZone)
                .getRules()
                .getOffset(Instant.EPOCH)
                .equals(ZoneOffset.UTC),
        ).toBe(true);
    });

    it.each([
        ['Z'],
        ['+03:00'],
        ['-03:00'],
        ['+1'],
    ])('creates an offset-based zone from the ID "%s"', (id: string) => {
        expect(TimeZone.of(id)).toBeInstanceOf(ZoneOffset);
    });

    it.each([
        ['UTC', 'UTC'],
        ['GMT', 'GMT'],
        ['UT', 'UT'],
        ['GMT0', 'GMT0'],
        ['GMT+03:00', 'GMT+03:00'],
        ['UTC-05:30', 'UTC-05:30'],
        ['UT+00:00', 'UT'],
    ])('creates a region-based zone from the prefixed ID "%s"', (id: string, expected: string) => {
        const zone = TimeZone.of(id);

        expect(zone).not.toBeInstanceOf(ZoneOffset);
        expect(zone.getId()).toBe(expected);
        expect(zone.getRules().isFixedOffset()).toBe(true);
    });

    it.each([
        ['GMT+03:00', 10_800],
        ['UTC-05:30', -19_800],
        ['UTC', 0],
    ])('resolves the fixed offset of "%s"', (id: string, totalSeconds: number) => {
        expect(
            TimeZone.of(id)
                .getRules()
                .getOffset(Instant.EPOCH)
                .equals(ZoneOffset.ofTotalSeconds(totalSeconds)),
        ).toBe(true);
    });

    it('should reject an offset-based ID with an unsupported prefix', () => {
        expect(() => TimeZone.ofOffset('CET', ZoneOffset.of('+01:00')))
            .toThrow('The prefix must be GMT, UTC or UT, but got "CET".');
    });

    it('creates a zone from a prefix and an offset', () => {
        expect(TimeZone.ofOffset('GMT', ZoneOffset.of('+03:00')).getId()).toBe('GMT+03:00');
        expect(TimeZone.ofOffset('GMT', ZoneOffset.UTC).getId()).toBe('GMT');
        expect(TimeZone.ofOffset('', ZoneOffset.of('+03:00')).equals(ZoneOffset.of('+03:00'))).toBe(true);
    });

    it('should reject a malformed offset in a prefixed ID', () => {
        expect(() => TimeZone.of('GMT+foo')).toThrow('Invalid offset ID "+foo".');
    });

    it('provides rules that vary over time for a region', () => {
        const rules = TimeZone.of('America/Sao_Paulo').getRules();

        expect(rules.isFixedOffset()).toBe(false);
        expect(rules.getOffset(Instant.parse('2024-01-01T00:00:00Z')).equals(ZoneOffset.of('-03:00')))
            .toBe(true);
        expect(rules.getOffset(Instant.parse('2018-01-01T00:00:00Z')).equals(ZoneOffset.of('-02:00')))
            .toBe(true);
    });

    it.each(['Europe/Paris', '-05:45', '+0545', 'UTC-05:45', 'GMT0'])(
        'reuses the zone and rules for "%s"',
        (id: string) => {
            const zone = TimeZone.of(id);
            const rules = zone.getRules();

            expect(TimeZone.of(id)).toBe(zone);
            expect(TimeZone.of(id).getRules()).toBe(rules);
        },
    );

    it('keeps a region structurally stable and cloneable after resolving an offset', () => {
        const zone = TimeZone.of('Pacific/Chatham');
        const before = structuredClone(zone);

        expect(LocalDateTime.ofInstant(Instant.EPOCH, zone)).toBeInstanceOf(LocalDateTime);
        expect(structuredClone(zone)).toEqual(before);
        expect(before).toEqual({id: 'Pacific/Chatham'});
        expect(TimeZone.of('Pacific/Chatham')).toBe(zone);
    });

    it.each(['+01:02:03', 'GMT-01:02:03'])(
        'keeps equal uncached zones structurally equal after reading "%s"',
        (id: string) => {
            const fresh = TimeZone.of(id);
            const used = TimeZone.of(id);

            expect(used).not.toBe(fresh);
            expect(isDeepStrictEqual(used, fresh)).toBe(true);

            expect(used.getId()).toBe(id);
            expect(used.getRules().getOffset(Instant.EPOCH).getTotalSeconds())
                .toBe(id.startsWith('GMT') ? -3723 : 3723);

            expect(used.equals(fresh)).toBe(true);
            expect(isDeepStrictEqual(used, fresh)).toBe(true);
            expect(structuredClone(used)).toEqual(structuredClone(fresh));
        },
    );

    it('shares region rules with direct lookups', () => {
        const rules = TimeZone.of('America/Sao_Paulo').getRules();

        expect(ZoneRules.ofRegion('America/Sao_Paulo')).toBe(rules);
    });

    it('shares prefixed zones across equivalent IDs and factories', () => {
        expect(TimeZone.of('UTC')).toBe(TimeZone.UTC);
        expect(TimeZone.of('UTC+00:00')).toBe(TimeZone.UTC);
        expect(TimeZone.of('UT+00:00')).toBe(TimeZone.of('UT'));
        expect(TimeZone.of('GMT+3')).toBe(TimeZone.ofOffset('GMT', ZoneOffset.ofTotal(3)));
    });

    it.each(['UTC', 'GMT', 'UT', 'GMT0'])('shares UTC rules with "%s"', (id: string) => {
        expect(TimeZone.of(id).getRules()).toBe(ZoneOffset.UTC.getRules());
    });

    it('leaves uncommon offsets uncached when supplied directly', () => {
        const offset = ZoneOffset.ofTotal(0, 0, 1);

        expect(TimeZone.ofOffset('GMT', offset)).not.toBe(TimeZone.ofOffset('GMT', offset));
    });

    it.each(['+01:02', 'GMT+01:02', '+00:00:01', 'GMT+00:00:01'])('does not cache "%s"', (id: string) => {
        expect(TimeZone.of(id)).not.toBe(TimeZone.of(id));
    });

    it('continues to reject invalid IDs after a successful lookup', () => {
        TimeZone.of('GMT+03:00');

        expect(() => TimeZone.of('GMT+03:60'))
            .toThrow('Offset minutes must be an integer between -59 and 59, but got 60.');
    });

    it.each([
        ['UTC', 'Z'],
        ['GMT+03:00', '+03:00'],
    ])('normalizes the fixed-offset zone "%s" to an offset', (id: string, expected: string) => {
        const normalized = TimeZone.of(id).normalized();

        expect(normalized).toBeInstanceOf(ZoneOffset);
        expect(normalized.equals(ZoneOffset.of(expected))).toBe(true);
    });

    it('does not normalize a zone whose offset varies', () => {
        const zone = TimeZone.of('America/Sao_Paulo');

        expect(zone.normalized()).toBe(zone);
    });

    it('normalizes an offset to itself', () => {
        const offset = ZoneOffset.of('-03:00');

        expect(offset.normalized().equals(offset)).toBe(true);
    });

    it('resolves the offset of a local date-time through its rules', () => {
        const rules = TimeZone.of('America/Sao_Paulo').getRules();
        const dateTime = LocalDateTime.parse('2024-06-01T12:00');

        expect(rules.resolveOffset(dateTime).equals(ZoneOffset.of('-03:00'))).toBe(true);
        expect(rules.isValidOffset(dateTime, ZoneOffset.of('-03:00'))).toBe(true);
        expect(rules.isValidOffset(dateTime, ZoneOffset.of('-02:00'))).toBe(false);
    });
});
