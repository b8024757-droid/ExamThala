package com.examthala.repository;

import com.examthala.entity.AdvertisementPlacement;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AdvertisementPlacementRepository extends JpaRepository<AdvertisementPlacement, String> {

    List<AdvertisementPlacement> findAllByOrderByPageGroupAscIdAsc();
}
