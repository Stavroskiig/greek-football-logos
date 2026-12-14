package com.gfl.api.repository;

import com.gfl.api.model.Team;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.stereotype.Repository;

@Repository
public interface TeamRepository extends JpaRepository<Team, String>, JpaSpecificationExecutor<Team> {
    @org.springframework.data.jpa.repository.Query("select t.id from Team t")
    java.util.Set<String> findAllTeamIds();

    Page<Team> findByLeagueId(String leagueId, Pageable pageable);
    Page<Team> findByLeagueIdAndNameContainingIgnoreCase(String leagueId, String name, Pageable pageable);
    Page<Team> findByNameContainingIgnoreCase(String name, Pageable pageable);
    Page<Team> findByIdIn(java.util.List<String> ids, Pageable pageable);
    Page<Team> findByIdInAndNameContainingIgnoreCase(java.util.List<String> ids, String name, Pageable pageable);

    @org.springframework.data.jpa.repository.Query(
            value = "SELECT * FROM team WHERE sport = :sport AND gender = :gender ORDER BY RANDOM() LIMIT :limit",
            nativeQuery = true)
    java.util.List<Team> findRandomTeams(
            @org.springframework.data.repository.query.Param("sport") String sport,
            @org.springframework.data.repository.query.Param("gender") String gender,
            @org.springframework.data.repository.query.Param("limit") int limit);

    @org.springframework.data.jpa.repository.Query(
            value = "SELECT t.* FROM team t JOIN league l ON t.league_id = l.id WHERE t.sport = :sport AND t.gender = :gender AND l.name IN :leagueNames ORDER BY RANDOM() LIMIT :limit",
            nativeQuery = true)
    java.util.List<Team> findRandomTeamsByLeagues(
            @org.springframework.data.repository.query.Param("sport") String sport,
            @org.springframework.data.repository.query.Param("gender") String gender,
            @org.springframework.data.repository.query.Param("leagueNames") java.util.List<String> leagueNames,
            @org.springframework.data.repository.query.Param("limit") int limit);
}
