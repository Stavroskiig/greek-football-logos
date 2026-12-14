package com.gfl.api;

import com.gfl.api.dto.LogoSyncDTO;
import com.gfl.api.model.Sport;
import com.gfl.api.model.Team;
import com.gfl.api.repository.LeagueRepository;
import com.gfl.api.repository.TeamRepository;
import com.gfl.api.service.TeamService;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Optional;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.*;

class TeamImportTest {
    private final TeamRepository teams = mock(TeamRepository.class);
    private final LeagueRepository leagues = mock(LeagueRepository.class);
    private final TeamService service = new TeamService(teams, leagues);

    private LogoSyncDTO logo(Sport sport) {
        LogoSyncDTO logo = new LogoSyncDTO();
        logo.setName("Club");
        logo.setPath("club.png");
        logo.setSport(sport);
        return logo;
    }

    @Test
    void skipsExistingTeamsAcrossRestartsButImportsNewSport() {
        var manifest = List.of(logo(null), logo(Sport.VOLLEYBALL));
        when(teams.findAllTeamIds()).thenReturn(Set.of("club"))
                .thenReturn(Set.of("club", "club-volleyball-men"));

        assertEquals(1, service.importMissingTeams(manifest));
        assertEquals(0, service.importMissingTeams(manifest));

        verify(teams, never()).findById("club");
        verify(teams).save(argThat(team -> team.getId().equals("club-volleyball-men")));
        verify(teams, times(1)).save(any(Team.class));
        verify(leagues, never()).findById("other");
    }

    @Test
    void includesHistoryForNewTeamAndLeavesManualUpdatesAvailable() {
        Team club = new Team();
        club.setId("club");
        when(teams.findById("club")).thenReturn(Optional.empty()).thenReturn(Optional.of(club));
        var old = logo(null);
        old.setIsCurrent(false);
        old.setPath("old.png");
        assertEquals(1, service.importMissingTeams(List.of(logo(null), old)));
        assertEquals("old.png", club.getHistoricalLogos().get(0).getPath());

        when(teams.findAllTeamIds()).thenReturn(Set.of("club"));
        assertEquals(0, service.importMissingTeams(List.of(old)));
        assertEquals(1, club.getHistoricalLogos().size());
        assertEquals(0, service.syncTeamsFromManifest(List.of(logo(null))));
        assertEquals("club.png", club.getPrimaryLogo().getPath());
    }
}
